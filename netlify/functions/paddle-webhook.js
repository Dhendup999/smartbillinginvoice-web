/**
 * Smart Billing & Retail POS — Paddle Billing v2 Webhook Handler (Zero-Dependency Netlify Function)
 * Endpoint: /.netlify/functions/paddle-webhook
 * Upgraded for v4.5.1: Asymmetric ECDSA P-256 (SB5) Signing + Verified Domain Resend Delivery
 */

const crypto = require("crypto");
const { IS_SANDBOX, PADDLE_API_BASE, MONTHLY_PRICE_ID, YEARLY_PRICE_ID, getApiKey, getWebhookSecret } = require("../lib/paddle");

const JSON_HEADERS = { "Content-Type": "application/json" };
const IP_CACHE_TTL_MS = 60 * 60 * 1000;
let ipCache = { cidrs: null, fetchedAt: 0 };

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function getPaddleWebhookCidrs() {
  const fresh = ipCache.cidrs && Date.now() - ipCache.fetchedAt < IP_CACHE_TTL_MS;
  if (fresh) return ipCache.cidrs;
  try {
    const res = await fetch(`${PADDLE_API_BASE}/ips`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const cidrs = json?.data?.ipv4_cidrs;
    if (!Array.isArray(cidrs) || cidrs.length === 0) throw new Error("no ipv4_cidrs in response");
    ipCache = { cidrs, fetchedAt: Date.now() };
  } catch (err) {
    console.error("Could not refresh Paddle IP list:", err.message);
  }
  return ipCache.cidrs;
}

function ipv4ToInt(ip) {
  const parts = String(ip).trim().split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p) || Number(p) > 255) return null;
    n = n * 256 + Number(p);
  }
  return n;
}

function ipInCidrs(ip, cidrs) {
  const ipStr = String(ip || "").replace(/^::ffff:/i, "");
  const ipInt = ipv4ToInt(ipStr);
  if (ipInt === null) return false;
  return cidrs.some((cidr) => {
    const [base, bitsStr] = String(cidr).split("/");
    const bits = bitsStr === undefined ? 32 : Number(bitsStr);
    const baseInt = ipv4ToInt(base);
    if (baseInt === null || !(bits >= 0 && bits <= 32)) return false;
    const size = 2 ** (32 - bits);
    return Math.floor(ipInt / size) === Math.floor(baseInt / size);
  });
}

function getClientIp(headers) {
  const h = headers || {};
  return h["x-nf-client-connection-ip"] || h["X-Nf-Client-Connection-Ip"] || "";
}

function sha256(str) {
  return crypto.createHash("sha256").update(str, "utf8").digest("hex");
}

function normalizePem(rawPem) {
  const cleaned = String(rawPem || "").trim().replace(/^["']|["']$/g, "");
  if (!cleaned) return "";
  return cleaned.includes("\\n") ? cleaned.replace(/\\n/g, "\n") : cleaned;
}

function generateSb5LicenseKey({ storeId, plan = "YEARLY", expiryYyyyMmDd, nonce, privateKeyPemOverride }) {
  const privateKeyPem = normalizePem(privateKeyPemOverride || process.env.SB5_PRIVATE_KEY_PEM);
  if (!privateKeyPem) {
    throw new Error("SB5_PRIVATE_KEY_PEM is not configured in Netlify Functions environment.");
  }
  const cleanStoreId = String(storeId || "").trim().toUpperCase();
  if (!cleanStoreId) {
    throw new Error("Missing storeId for SB5 license binding.");
  }
  const normPlan = String(plan).toUpperCase() === "MONTHLY" ? "MONTHLY" : "YEARLY";
  const normExp = String(expiryYyyyMmDd || "").replace(/[^0-9]/g, "").slice(0, 8);
  if (!/^\d{8}$/.test(normExp)) {
    throw new Error("Invalid expiryYyyyMmDd (expected YYYYMMDD).");
  }
  const normNonce = (nonce ? String(nonce) : crypto.randomBytes(2).toString("hex"))
    .toUpperCase()
    .replace(/[^0-9A-F]/g, "")
    .slice(0, 4)
    .padEnd(4, "0");

  const payload = `SB5|${normPlan}|${normExp}|${normNonce}|${cleanStoreId}`;
  // IEEE P1363 produces the exact 64-byte (r || s) signature required by browser Web Crypto ECDSA P-256
  const sigBuf = crypto.sign("sha256", Buffer.from(payload, "utf8"), {
    key: privateKeyPem,
    dsaEncoding: "ieee-p1363"
  });
  const sigB64Url = sigBuf.toString("base64url");
  return `SB5-${normPlan}-${normExp}-${normNonce}-${sigB64Url}`;
}

// Legacy SB4 helper kept for backwards-compatible test exports
function generateStoreBoundKey(storeActivationId, plan, expiryYyyyMmDd, sealSalt, masterPepper, nonce = "") {
  const cleanStoreId = String(storeActivationId || "").trim().toUpperCase();
  const normPlan = String(plan).toUpperCase() === "MONTHLY" ? "MONTHLY" : "YEARLY";
  const normExp = String(expiryYyyyMmDd).replace(/[^0-9]/g, "").slice(0, 8);
  const normNonce = (nonce
    ? String(nonce).toUpperCase().replace(/[^0-9A-F]/g, "")
    : crypto.randomBytes(2).toString("hex").toUpperCase()
  ).slice(0, 4).padEnd(4, "0");

  let digest = sha256(`SB4_KEY_GEN|${normPlan}|${normExp}|${normNonce}|${cleanStoreId}|${sealSalt}|${masterPepper}`);
  for (let i = 0; i < 2048; i++) {
    digest = sha256(`${digest}|${i}|${normNonce}|${cleanStoreId}`);
  }
  const sig = digest.slice(0, 12).toUpperCase();
  return `SB4-${normPlan}-${normExp}-${normNonce}-${sig}`;
}

function verifyPaddleSignature(rawBody, signatureHeader, webhookSecret, toleranceSec = 300) {
  if (!rawBody || !signatureHeader || !webhookSecret) return false;
  const parts = String(signatureHeader).split(";").map((s) => s.trim());
  let ts = null;
  const h1List = [];
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k === "ts") ts = v;
    if (k === "h1") h1List.push(v);
  }
  if (!ts || h1List.length === 0) return false;

  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > toleranceSec) return false;

  const expectedHex = crypto
    .createHmac("sha256", webhookSecret)
    .update(`${ts}:${rawBody}`, "utf8")
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  return h1List.some((h1) => {
    const actualBuf = Buffer.from(h1, "utf8");
    return actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf);
  });
}

function addDaysYyyyMmDd(days) {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

function detectPlan(txData) {
  const items = Array.isArray(txData?.items) ? txData.items : [];
  for (const item of items) {
    const pId = item?.price?.id || item?.price_id || "";
    const interval = item?.price?.billing_cycle?.interval || "";
    if (pId === MONTHLY_PRICE_ID || interval === "month") return "MONTHLY";
    if (pId === YEARLY_PRICE_ID || interval === "year") return "YEARLY";
  }
  return null; // Unknown plan -> route to owner alert instead of guessing YEARLY
}

async function fetchPaddleCustomerEmail(customerId) {
  const apiKey = getApiKey();
  if (!apiKey || !customerId) return "";
  try {
    const res = await fetch(`${PADDLE_API_BASE}/customers/${encodeURIComponent(customerId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return "";
    const json = await res.json();
    return json?.data?.email || "";
  } catch (err) {
    console.error("Failed to fetch Paddle customer email:", err.message);
    return "";
  }
}

async function sendResendEmail({ to, bcc, subject, html }) {
  const apiKey = String(process.env.RESEND_API_KEY || "").trim().replace(/^["']|["']$/g, "");
  if (!apiKey) {
    if (IS_SANDBOX) {
      console.warn(`[SANDBOX MOCK EMAIL] Would send "${subject}" to ${[].concat(to).join(", ")}`);
      return { mocked: true };
    }
    throw new Error("RESEND_API_KEY is not configured in Netlify Functions environment");
  }
  const from = String(process.env.RESEND_FROM_EMAIL || "").trim().replace(/^["']|["']$/g, "")
    || "Smart Billing <license@smartbillinginvoice.in>";
  const payload = { from, to: Array.isArray(to) ? to : [to], subject, html };
  if (bcc) payload.bcc = Array.isArray(bcc) ? bcc : [bcc];

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) {
    const errText = await res.text();
    console.error(`Resend API failure (status=${res.status}, from=${from}):`, errText);
    throw new Error(`Resend API error ${res.status}: ${errText}`);
  }
  return res.json();
}

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: JSON_HEADERS, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  const cidrs = await getPaddleWebhookCidrs();
  if (!cidrs) {
    return { statusCode: 503, headers: JSON_HEADERS, body: JSON.stringify({ error: "Allowlist unavailable" }) };
  }
  const clientIp = getClientIp(event.headers);
  if (!ipInCidrs(clientIp, cidrs)) {
    console.warn(`Rejected webhook from non-Paddle IP: ${clientIp || "unknown"}`);
    return { statusCode: 403, headers: JSON_HEADERS, body: JSON.stringify({ error: "Forbidden" }) };
  }

  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64").toString("utf8")
    : (event.body || "");

  const sigHeader = event.headers["paddle-signature"] || event.headers["Paddle-Signature"] || "";
  const webhookSecret = getWebhookSecret();
  if (!webhookSecret) {
    console.error("PADDLE_WEBHOOK_SECRET missing or invalid; rejecting webhook.");
  }

  if (!verifyPaddleSignature(rawBody, sigHeader, webhookSecret)) {
    return { statusCode: 401, headers: JSON_HEADERS, body: JSON.stringify({ error: "Invalid Paddle-Signature" }) };
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { statusCode: 400, headers: JSON_HEADERS, body: JSON.stringify({ error: "Invalid JSON" }) };
  }

  console.log(`Paddle webhook received: ${payload.event_type} (${payload.data?.id || "no id"})`);

  if (payload.event_type !== "transaction.completed") {
    return {
      statusCode: 200,
      headers: JSON_HEADERS,
      body: JSON.stringify({ ok: true, ignored: payload.event_type || "unknown" })
    };
  }

  const tx = payload.data || {};
  const txId = tx.id || "unknown";
  const plan = detectPlan(tx);
  const storeIdRaw = tx.custom_data?.storeActivationId || tx.custom_data?.store_activation_id || "";
  const storeId = String(storeIdRaw).trim().toUpperCase();
  const isValidStoreId = /^RTL-[0-9A-F]{4}-[0-9A-F]{4}$/.test(storeId);

  const referredByRaw = tx.custom_data?.referredByStoreId || tx.custom_data?.referred_by_store_id || "";
  const referredBy = String(referredByRaw).trim().toUpperCase();
  const isRecurringRenewal = tx.origin === "subscription_recurring";
  const referralHtml = referredBy && !isRecurringRenewal
    ? `<p style="padding:10px;background:#fef3c7;border-radius:6px;color:#92400e;"><strong>Referral Alert:</strong> Referred by Store ID <code>${escapeHtml(referredBy)}</code> &mdash; issue +30-day bonus SB5 key.</p>`
    : "";

  let customerEmail = tx.customer?.email || tx.details?.customer?.email || "";
  if (!customerEmail && tx.customer_id) {
    customerEmail = await fetchPaddleCustomerEmail(tx.customer_id);
  }

  const ownerEmail = String(process.env.OWNER_ALERT_EMAIL || "").trim() || "smartpocketledger@gmail.com";
  const hasSb5PrivateKey = Boolean(normalizePem(process.env.SB5_PRIVATE_KEY_PEM));

  try {
    if (plan && isValidStoreId && hasSb5PrivateKey && customerEmail) {
      const expiryYyyyMmDd = addDaysYyyyMmDd(plan === "MONTHLY" ? 32 : 367);
      const licenseKey = generateSb5LicenseKey({ storeId, plan, expiryYyyyMmDd });
      await sendResendEmail({
        to: customerEmail,
        bcc: ownerEmail,
        subject: `Your Smart Billing & Retail POS Pro License Key (${storeId})`,
        html: `
          <h2>Thank you for subscribing to Smart Billing &amp; Retail POS!</h2>
          <p>Your <strong>${escapeHtml(plan)}</strong> Pro license is ready.</p>
          <p><strong>Store Activation ID:</strong> <code>${escapeHtml(storeId)}</code><br/>
          <strong>Valid Until:</strong> ${escapeHtml(expiryYyyyMmDd)}<br/>
          <strong>License Key:</strong></p>
          <pre style="padding:12px;background:#f1f5f9;border-radius:8px;font-size:15px;word-break:break-all;white-space:pre-wrap;">${escapeHtml(licenseKey)}</pre>
          <p>Open your POS app at <a href="https://smartretailergrocery.netlify.app">smartretailergrocery.netlify.app</a>, go to <strong>Manage Subscription / Enter License Key</strong>, paste the key above, and tap <strong>Verify &amp; Activate</strong>.</p>
          <p style="font-size:12px;color:#64748b;">Transaction ID: ${escapeHtml(txId)}</p>
          ${referralHtml}
        `
      });
      return { statusCode: 200, headers: JSON_HEADERS, body: JSON.stringify({ ok: true, issued: true, keyVersion: "SB5", storeId, plan, referredBy: referredBy || null }) };
    } else {
      const missingNote = !hasSb5PrivateKey
        ? "<p style=\"color:#b91c1c;\"><strong>Setup Note:</strong> <code>SB5_PRIVATE_KEY_PEM</code> is not yet set in Netlify Environment Variables, so automatic SB5 signing was skipped.</p>"
        : "";
      await sendResendEmail({
        to: ownerEmail,
        subject: `[Action Needed] Paddle Payment Completed (${txId})`,
        html: `
          <h3>Paddle Payment Received</h3>
          <p><strong>Transaction ID:</strong> ${escapeHtml(txId)}<br/>
          <strong>Plan:</strong> ${escapeHtml(plan || "UNKNOWN — check Paddle dashboard")}<br/>
          <strong>Customer Email:</strong> ${escapeHtml(customerEmail || "Not provided (check Paddle dashboard)")}<br/>
          <strong>Store Activation ID:</strong> ${escapeHtml(storeId || "Not entered at checkout")}</p>
          ${missingNote}
          ${referralHtml}
          <p>Generate the <strong>SB5</strong> key in your Owner Private Key Generator (v4.5) once verified.</p>
        `
      });
      return { statusCode: 200, headers: JSON_HEADERS, body: JSON.stringify({ ok: true, issued: false, fallbackAlertSent: true, referredBy: referredBy || null }) };
    }
  } catch (err) {
    console.error("Webhook fulfillment error:", err);
    return { statusCode: 500, headers: JSON_HEADERS, body: JSON.stringify({ error: "Fulfillment error", detail: err.message }) };
  }
};

exports._test = { generateSb5LicenseKey, generateStoreBoundKey, verifyPaddleSignature, detectPlan, ipInCidrs, escapeHtml };
