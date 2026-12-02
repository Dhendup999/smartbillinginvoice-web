/**
 * Smart Billing & Retail POS — Paddle Billing v2 Webhook Handler (Zero-Dependency Netlify Function)
 * Endpoint: /.netlify/functions/paddle-webhook
 * Upgraded for v4.5.2:
 *   - Asymmetric ECDSA P-256 (SB5) Signing for MONTHLY, YEARLY & stackable BONUS30 keys
 *   - Verified Domain Resend Email Delivery (license@smartbillinginvoice.in)
 *   - Automated Stackable Referral Rewards (+30d SB5-BONUS30 bound to referrer Store ID, self-referral blocked)
 *   - Automated Refund & Chargeback Revocation (commits buyer Store ID + deterministic BON5 referral tag to revoked-keys.json on GitHub)
 */

const crypto = require("crypto");
const { IS_SANDBOX, PADDLE_API_BASE, MONTHLY_PRICE_ID, YEARLY_PRICE_ID, getApiKey, getWebhookSecret } = require("../lib/paddle");

const JSON_HEADERS = { "Content-Type": "application/json" };
const IP_CACHE_TTL_MS = 60 * 60 * 1000;
const STORE_ID_REGEX = /^RTL-[0-9A-F]{4}-[0-9A-F]{4}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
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

function formatUtcYyyyMmDd(dateObj) {
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

function getDeterministicBonusNonce(transactionId) {
  return sha256(`BONUS30|${String(transactionId || "").trim()}`).slice(0, 8).toUpperCase();
}

function getDeterministicBonusRevocationTag(referredByStoreId, transactionId) {
  const cleanRef = String(referredByStoreId || "").trim().toUpperCase();
  if (!STORE_ID_REGEX.test(cleanRef) || !transactionId) return "";
  return `BON5-${cleanRef}-${getDeterministicBonusNonce(transactionId)}`;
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
  const rawPlan = String(plan || "YEARLY").toUpperCase();
  const normPlan = rawPlan === "MONTHLY" ? "MONTHLY" : (rawPlan === "BONUS30" ? "BONUS30" : "YEARLY");
  const normExp = String(expiryYyyyMmDd || "").replace(/[^0-9]/g, "").slice(0, 8);
  if (!/^\d{8}$/.test(normExp)) {
    throw new Error("Invalid expiryYyyyMmDd (expected YYYYMMDD).");
  }
  const defaultLen = normPlan === "BONUS30" ? 8 : 4;
  const rawNonce = nonce ? String(nonce) : crypto.randomBytes(defaultLen / 2).toString("hex");
  const normNonce = rawNonce
    .toUpperCase()
    .replace(/[^0-9A-F]/g, "")
    .slice(0, 8)
    .padEnd(defaultLen, "0");

  const payload = `SB5|${normPlan}|${normExp}|${normNonce}|${cleanStoreId}`;
  // IEEE P1363 produces the exact 64-byte (r || s) signature required by browser Web Crypto ECDSA P-256
  const sigBuf = crypto.sign("sha256", Buffer.from(payload, "utf8"), {
    key: privateKeyPem,
    dsaEncoding: "ieee-p1363"
  });
  const sigB64Url = sigBuf.toString("base64url");
  return `SB5-${normPlan}-${normExp}-${normNonce}-${sigB64Url}`;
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

async function fetchPaddleJson(path) {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  const res = await fetch(`${PADDLE_API_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json"
    },
    signal: AbortSignal.timeout(8000)
  });
  if (!res.ok) {
    console.warn(`Paddle API ${path} returned HTTP ${res.status}`);
    return null;
  }
  return res.json();
}

async function resolveBuyerEmail(txnData) {
  const direct = txnData?.customer?.email || txnData?.billing_details?.email || txnData?.checkout?.customer?.email || "";
  if (EMAIL_REGEX.test(String(direct).trim())) return String(direct).trim().toLowerCase();
  if (txnData?.customer_id) {
    const cust = await fetchPaddleJson(`/customers/${encodeURIComponent(txnData.customer_id)}`);
    const fetched = cust?.data?.email || "";
    if (EMAIL_REGEX.test(String(fetched).trim())) return String(fetched).trim().toLowerCase();
  }
  return "";
}

function detectPlanFromTransaction(txnData) {
  const items = Array.isArray(txnData?.items) ? txnData.items : [];
  for (const it of items) {
    const pid = it?.price?.id || it?.price_id || "";
    if (MONTHLY_PRICE_ID && pid === MONTHLY_PRICE_ID) return { plan: "MONTHLY", days: 31 };
    if (YEARLY_PRICE_ID && pid === YEARLY_PRICE_ID) return { plan: "YEARLY", days: 366 };
    const interval = String(it?.price?.billing_cycle?.interval || "").toLowerCase();
    if (interval === "month") return { plan: "MONTHLY", days: 31 };
    if (interval === "year") return { plan: "YEARLY", days: 366 };
  }
  return { plan: "YEARLY", days: 366 };
}

async function sendResendEmail({ to, subject, html, text }) {
  const resendKey = String(process.env.RESEND_API_KEY || "").trim();
  if (!resendKey) {
    throw new Error("RESEND_API_KEY is not configured in Netlify Functions environment");
  }
  const fromAddr = String(process.env.RESEND_FROM_EMAIL || "Smart Billing POS <license@smartbillinginvoice.in>").trim();
  const replyTo = String(process.env.OWNER_SUPPORT_EMAIL || "smartpocketledger@gmail.com").trim();

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: fromAddr,
      to: Array.isArray(to) ? to : [to],
      reply_to: replyTo,
      subject,
      html,
      text
    }),
    signal: AbortSignal.timeout(10000)
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Resend HTTP ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json();
}

// Automatically append refunded buyer Store ID and/or deterministic referral BON5 tag to revoked-keys.json in GitHub
async function appendToGitHubRevokedKeys({ addStoreIds = [], addLicenseIds = [], reason = "Paddle Refund" }) {
  const ghToken = String(process.env.GITHUB_REVOCATION_TOKEN || "").trim();
  const ghRepo = String(process.env.GITHUB_REVOCATION_REPO || "").trim(); // e.g. "username/smartbillinginvoice-web"
  const ghBranch = String(process.env.GITHUB_REVOCATION_BRANCH || "main").trim();

  if (!ghToken || !ghRepo) {
    return { committed: false, skippedReason: "GITHUB_REVOCATION_TOKEN or GITHUB_REVOCATION_REPO not configured" };
  }

  const fileUrl = `https://api.github.com/repos/${ghRepo}/contents/revoked-keys.json?ref=${encodeURIComponent(ghBranch)}`;
  const headers = {
    Authorization: `Bearer ${ghToken}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "smartbillinginvoice-webhook"
  };

  const getRes = await fetch(fileUrl, { headers, signal: AbortSignal.timeout(8000) });
  if (!getRes.ok) {
    throw new Error(`GitHub GET revoked-keys.json failed: HTTP ${getRes.status}`);
  }
  const fileMeta = await getRes.json();
  const currentContent = Buffer.from(fileMeta.content || "", "base64").toString("utf8");
  const json = JSON.parse(currentContent || "{}");

  const licSet = new Set(Array.isArray(json.revokedLicenseIds) ? json.revokedLicenseIds.map((x) => String(x).toUpperCase()) : []);
  const sidSet = new Set(Array.isArray(json.revokedStoreIds) ? json.revokedStoreIds.map((x) => String(x).toUpperCase()) : []);

  let changed = false;
  for (const s of addStoreIds) {
    const clean = String(s || "").trim().toUpperCase();
    if (clean && !sidSet.has(clean)) { sidSet.add(clean); changed = true; }
  }
  for (const l of addLicenseIds) {
    const clean = String(l || "").trim().toUpperCase();
    if (clean && !licSet.has(clean)) { licSet.add(clean); changed = true; }
  }

  if (!changed) {
    return { committed: false, alreadyRevoked: true };
  }

  const updatedObj = {
    version: Number(json.version) || 1,
    updatedAt: new Date().toISOString(),
    note: json.note || "Revoked Store IDs and License/Bonus IDs.",
    revokedLicenseIds: Array.from(licSet),
    revokedStoreIds: Array.from(sidSet)
  };
  const encoded = Buffer.from(JSON.stringify(updatedObj, null, 2) + "\n", "utf8").toString("base64");

  const putRes = await fetch(`https://api.github.com/repos/${ghRepo}/contents/revoked-keys.json`, {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: `Auto-revoke on ${reason}`,
      content: encoded,
      sha: fileMeta.sha,
      branch: ghBranch
    }),
    signal: AbortSignal.timeout(8000)
  });

  if (!putRes.ok) {
    const errTxt = await putRes.text().catch(() => "");
    throw new Error(`GitHub PUT revoked-keys.json failed: HTTP ${putRes.status} ${errTxt.slice(0, 200)}`);
  }
  return { committed: true, revokedStoreIds: addStoreIds, revokedLicenseIds: addLicenseIds };
}

async function handleTransactionCompleted(txnData) {
  const ownerEmail = String(process.env.OWNER_SUPPORT_EMAIL || "smartpocketledger@gmail.com").trim();
  const txnId = String(txnData?.id || "").trim();
  const customData = txnData?.custom_data || {};
  const storeId = String(customData.storeId || customData.store_id || "").trim().toUpperCase();
  const referredBy = String(customData.referredBy || customData.referred_by || "").trim().toUpperCase();
  const referrerEmailRaw = String(customData.referrerEmail || customData.referrer_email || "").trim().toLowerCase();
  const referrerEmail = EMAIL_REGEX.test(referrerEmailRaw) ? referrerEmailRaw : "";
  const buyerEmail = await resolveBuyerEmail(txnData);
  const { plan, days } = detectPlanFromTransaction(txnData);

  const expiryDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const expiryYyyyMmDd = formatUtcYyyyMmDd(expiryDate);
  const expiryReadable = `${expiryYyyyMmDd.slice(0, 4)}-${expiryYyyyMmDd.slice(4, 6)}-${expiryYyyyMmDd.slice(6, 8)}`;

  // 1. Fulfill Buyer's Primary License Key
  if (STORE_ID_REGEX.test(storeId) && buyerEmail) {
    const sb5Key = generateSb5LicenseKey({ storeId, plan, expiryYyyyMmDd });
    await sendResendEmail({
      to: buyerEmail,
      subject: `Your Smart Retail POS License Key (${plan} — ${storeId})`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0f172a;color:#f1f5f9;border-radius:16px;">
          <h2 style="margin:0 0 8px;color:#2dd4bf;">Smart Billing &amp; Retail POS — License Activated</h2>
          <p style="font-size:14px;color:#cbd5e1;">Thank you for upgrading to <strong>${escapeHtml(plan)} Pro</strong>. Your store-bound ECDSA <code>SB5</code> license key is ready:</p>
          <div style="background:#020617;border:1px dashed #334155;border-radius:12px;padding:14px;margin:16px 0;font-family:monospace;font-size:13px;color:#fcd34d;word-break:break-all;">${escapeHtml(sb5Key)}</div>
          <p style="font-size:13px;color:#cbd5e1;"><strong>Store ID:</strong> <code>${escapeHtml(storeId)}</code><br><strong>Valid Until:</strong> ${escapeHtml(expiryReadable)}<br><strong>Order Ref:</strong> ${escapeHtml(txnId)}</p>
          <ol style="font-size:13px;color:#e2e8f0;padding-left:18px;line-height:1.6;">
            <li>Open <a href="https://smartretailergrocery.netlify.app" style="color:#2dd4bf;">smartretailergrocery.netlify.app</a> on your shop device.</li>
            <li>Tap <strong>Plans / Manage Subscription</strong>.</li>
            <li>Paste your <code>SB5</code> key into <strong>Step 3</strong> and tap <strong>Verify &amp; Activate</strong>.</li>
          </ol>
          <p style="font-size:12px;color:#94a3b8;margin-top:20px;">Need help? Reply to this email or write to ${escapeHtml(ownerEmail)}.</p>
        </div>
      `,
      text: `Smart Billing & Retail POS (${plan} Pro)\nStore ID: ${storeId}\nValid Until: ${expiryReadable}\nOrder Ref: ${txnId}\n\nYour SB5 License Key:\n${sb5Key}\n\nActivate at https://smartretailergrocery.netlify.app -> Plans -> Step 3 -> Verify & Activate.`
    });
  } else {
    // Buyer checked out without a Store ID — alert owner for manual handover
    await sendResendEmail({
      to: ownerEmail,
      subject: `[Action Required] Paddle Paid Order Missing Store ID (${txnId})`,
      html: `<p>A paid <strong>${escapeHtml(plan)}</strong> order completed without a valid Store ID.</p><p><strong>Txn:</strong> ${escapeHtml(txnId)}<br><strong>Buyer Email:</strong> ${escapeHtml(buyerEmail || "Unknown")}<br><strong>Provided Store ID:</strong> ${escapeHtml(storeId || "(blank)")}</p><p>Reply to the buyer to request their <code>RTL-XXXX-XXXX</code> Store ID and issue their key using your personal SB5 generator.</p>`,
      text: `Paid ${plan} order missing Store ID.\nTxn: ${txnId}\nBuyer Email: ${buyerEmail || "Unknown"}\nStore ID: ${storeId || "(blank)"}`
    });
  }

  // 2. Automated Stackable BONUS30 Referral Fulfillment (Strict Self-Referral Block)
  if (STORE_ID_REGEX.test(referredBy) && referredBy !== storeId && txnId) {
    const bonusNonce = getDeterministicBonusNonce(txnId);
    const redeemByYyyyMmDd = formatUtcYyyyMmDd(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000));
    const bonusKey = generateSb5LicenseKey({
      storeId: referredBy,
      plan: "BONUS30",
      expiryYyyyMmDd: redeemByYyyyMmDd,
      nonce: bonusNonce
    });
    const bonusRevTag = getDeterministicBonusRevocationTag(referredBy, txnId);

    if (referrerEmail) {
      await sendResendEmail({
        to: referrerEmail,
        subject: `🎁 You Earned +30 Free Days! Stackable Referral Key (${referredBy})`,
        html: `
          <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0f172a;color:#f1f5f9;border-radius:16px;">
            <h2 style="margin:0 0 8px;color:#fbbf24;">You Earned +30 Free Days!</h2>
            <p style="font-size:14px;color:#cbd5e1;">A fellow shopkeeper just subscribed using your referral link! Here is your <strong>stackable +30-day bonus key</strong> bound to <code>${escapeHtml(referredBy)}</code>:</p>
            <div style="background:#020617;border:1px dashed #334155;border-radius:12px;padding:14px;margin:16px 0;font-family:monospace;font-size:13px;color:#fcd34d;word-break:break-all;">${escapeHtml(bonusKey)}</div>
            <p style="font-size:13px;color:#cbd5e1;">This key automatically <strong>stacks +30 days onto your current expiry date</strong> (whether you are on a Free Trial, Monthly, or Annual Pro plan). Refer 10 shops to stack +300 free days!</p>
            <ol style="font-size:13px;color:#e2e8f0;padding-left:18px;line-height:1.6;">
              <li>Open <a href="https://smartretailergrocery.netlify.app" style="color:#2dd4bf;">smartretailergrocery.netlify.app</a>.</li>
              <li>Tap <strong>Plans / Manage Subscription</strong>.</li>
              <li>Paste the <code>SB5-BONUS30</code> key into <strong>Step 3</strong> and tap <strong>Verify &amp; Activate</strong>.</li>
            </ol>
            <p style="font-size:11px;color:#94a3b8;margin-top:16px;">Note: If the referred order is refunded within the 14-day refund window, these +30 bonus days are automatically reversed while your own paid plan remains unaffected. Ref: ${escapeHtml(bonusRevTag)}</p>
          </div>
        `,
        text: `You Earned +30 Free Days on Smart Retail POS!\nStore ID: ${referredBy}\nStackable SB5-BONUS30 Key:\n${bonusKey}\n\nPaste into Plans -> Step 3 -> Verify & Activate. It adds +30 days on top of your current expiry date. Ref: ${bonusRevTag}`
      });
    } else {
      // Buyer entered referredBy manually without referrerEmail in link -> send pre-signed key to owner
      await sendResendEmail({
        to: ownerEmail,
        subject: `[Referral Ready to Forward] +30d BONUS30 Key for ${referredBy}`,
        html: `<p>Order <code>${escapeHtml(txnId)}</code> (Buyer: <code>${escapeHtml(storeId || "N/A")}</code>) credited referrer <code>${escapeHtml(referredBy)}</code>, but no referrer email was in the checkout link.</p><p><strong>Pre-signed Stackable Key:</strong><br><code>${escapeHtml(bonusKey)}</code></p><p><strong>Revocation Tag:</strong> <code>${escapeHtml(bonusRevTag)}</code></p>`,
        text: `Referral earned for ${referredBy} (Order ${txnId}).\nPre-signed BONUS30 key:\n${bonusKey}\nRevocation Tag: ${bonusRevTag}`
      });
    }
  }
}

async function handleAdjustmentEvent(adjData) {
  const ownerEmail = String(process.env.OWNER_SUPPORT_EMAIL || "smartpocketledger@gmail.com").trim();
  const action = String(adjData?.action || "").toLowerCase();
  const status = String(adjData?.status || "").toLowerCase();
  const txnId = String(adjData?.transaction_id || "").trim();

  if (!["refund", "chargeback"].includes(action)) {
    return { ignored: true, reason: `action=${action}` };
  }
  if (status && status !== "approved") {
    return { ignored: true, reason: `status=${status} (waiting for approved)` };
  }
  if (!txnId) {
    return { ignored: true, reason: "missing transaction_id" };
  }

  const txnResp = await fetchPaddleJson(`/transactions/${encodeURIComponent(txnId)}`);
  const customData = txnResp?.data?.custom_data || {};
  const buyerStoreId = String(customData.storeId || customData.store_id || "").trim().toUpperCase();
  const referredBy = String(customData.referredBy || customData.referred_by || "").trim().toUpperCase();

  const addStoreIds = STORE_ID_REGEX.test(buyerStoreId) ? [buyerStoreId] : [];
  const addLicenseIds = [];
  if (STORE_ID_REGEX.test(referredBy) && referredBy !== buyerStoreId) {
    const bonusTag = getDeterministicBonusRevocationTag(referredBy, txnId);
    if (bonusTag) addLicenseIds.push(bonusTag);
  }

  let ghResult = { committed: false, skippedReason: "no IDs found" };
  if (addStoreIds.length > 0 || addLicenseIds.length > 0) {
    ghResult = await appendToGitHubRevokedKeys({
      addStoreIds,
      addLicenseIds,
      reason: `Paddle ${action} (${txnId})`
    });
  }

  await sendResendEmail({
    to: ownerEmail,
    subject: `[Auto-Revoke ${ghResult.committed ? "DONE" : "ACTION"}] Paddle ${action.toUpperCase()} (${txnId})`,
    html: `
      <p>A Paddle <strong>${escapeHtml(action)}</strong> was approved for transaction <code>${escapeHtml(txnId)}</code>.</p>
      <p><strong>Buyer Store ID to revoke:</strong> <code>${escapeHtml(addStoreIds.join(", ") || "None found")}</code><br>
      <strong>Referral Bonus Tag to subtract (-30d):</strong> <code>${escapeHtml(addLicenseIds.join(", ") || "None")}</code></p>
      <p><strong>GitHub Auto-Commit Status:</strong> ${ghResult.committed ? "✅ Automatically committed to revoked-keys.json" : escapeHtml(ghResult.alreadyRevoked ? "Already revoked" : (ghResult.skippedReason || "Manual update required"))}</p>
    `,
    text: `Paddle ${action} approved for ${txnId}.\nRevoke Store IDs: ${addStoreIds.join(", ") || "None"}\nRevoke Bonus Tags: ${addLicenseIds.join(", ") || "None"}\nGitHub Auto-Commit: ${ghResult.committed ? "DONE" : (ghResult.skippedReason || "Skipped")}`
  });

  return { revoked: ghResult.committed, addStoreIds, addLicenseIds };
}

exports.handler = async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: JSON_HEADERS, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64").toString("utf8")
    : String(event.body || "");

  const headers = event.headers || {};
  const sigHeader = headers["paddle-signature"] || headers["Paddle-Signature"] || "";
  const webhookSecret = getWebhookSecret();

  if (!verifyPaddleSignature(rawBody, sigHeader, webhookSecret)) {
    console.warn("Invalid Paddle webhook signature");
    return { statusCode: 401, headers: JSON_HEADERS, body: JSON.stringify({ error: "Invalid webhook signature" }) };
  }

  // Optional IP CIDR allow-list check (fail-open only if Paddle /ips is temporarily unreachable)
  const clientIp = getClientIp(headers);
  if (clientIp && !IS_SANDBOX) {
    const cidrs = await getPaddleWebhookCidrs();
    if (Array.isArray(cidrs) && cidrs.length > 0 && !ipInCidrs(clientIp, cidrs)) {
      console.warn("Blocked webhook from non-Paddle IP:", clientIp);
      return { statusCode: 403, headers: JSON_HEADERS, body: JSON.stringify({ error: "Unauthorized source IP" }) };
    }
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch (_) {
    return { statusCode: 400, headers: JSON_HEADERS, body: JSON.stringify({ error: "Invalid JSON payload" }) };
  }

  const eventType = String(payload?.event_type || "");
  const data = payload?.data || {};
  console.log(`Paddle webhook received: ${eventType} (${data?.id || "no-id"})`);

  try {
    if (eventType === "transaction.completed") {
      await handleTransactionCompleted(data);
    } else if (eventType === "adjustment.created" || eventType === "adjustment.updated") {
      await handleAdjustmentEvent(data);
    }
    return { statusCode: 200, headers: JSON_HEADERS, body: JSON.stringify({ ok: true, eventType }) };
  } catch (err) {
    console.error("Webhook fulfillment error:", err);
    return { statusCode: 500, headers: JSON_HEADERS, body: JSON.stringify({ error: err.message || "Fulfillment failed" }) };
  }
};

exports._test = {
  generateSb5LicenseKey,
  getDeterministicBonusNonce,
  getDeterministicBonusRevocationTag,
  verifyPaddleSignature
};
