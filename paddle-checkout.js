/**
 * Smart Billing & Retail POS — Paddle Billing v2 Checkout, 12-Currency Live Pricing & Automated Referral Engine (v4.5.3)
 * Supports:
 *   - Live localized currency preview via Paddle.PricePreview across 12 countries
 *   - Automatic live daily FX fallback (open.er-api.com, 12h cache) for currencies Paddle settles in USD (e.g. AED, BDT, NPR) or offline/ad-block fallback
 *   - Syncs Free Trial ($0) + Monthly + Annual price cards and Paddle Checkout locale with selected language & country
 *   - Direct POS handoff (?storeId=RTL-XXXX-XXXX&plan=yearly|monthly)
 *   - Automated referral links (?ref=RTL-XXXX-XXXX&rc=<base64url(referrerEmail)>)
 *   - Self-referral blocking & customData passthrough { storeId, referredBy, referrerEmail }
 */

const BASE_USD = {
  monthly: 3.99,
  yearly: 28.99
};

const COUNTRY_CURRENCY_INFO = {
  IN: { code: "INR", symbol: "₹", integer: true,  locale: "en-IN", fallbackFx: 85.0 },
  US: { code: "USD", symbol: "$", integer: false, locale: "en-US", fallbackFx: 1.0 },
  GB: { code: "GBP", symbol: "£", integer: false, locale: "en-GB", fallbackFx: 0.79 },
  DE: { code: "EUR", symbol: "€", integer: false, locale: "de-DE", fallbackFx: 0.94 },
  AE: { code: "AED", symbol: "AED ", integer: false, locale: "en-US", fallbackFx: 3.6725 },
  CA: { code: "CAD", symbol: "C$", integer: false, locale: "en-CA", fallbackFx: 1.40 },
  AU: { code: "AUD", symbol: "A$", integer: false, locale: "en-AU", fallbackFx: 1.54 },
  SG: { code: "SGD", symbol: "S$", integer: false, locale: "en-SG", fallbackFx: 1.34 },
  JP: { code: "JPY", symbol: "¥", integer: true,  locale: "en-US", fallbackFx: 152.0 },
  ZA: { code: "ZAR", symbol: "R ", integer: false, locale: "en-US", fallbackFx: 18.2 },
  BD: { code: "BDT", symbol: "৳", integer: true,  locale: "en-IN", fallbackFx: 120.0 },
  NP: { code: "NPR", symbol: "Rs ", integer: true, locale: "en-IN", fallbackFx: 136.0 }
};

const PADDLE_SUPPORTED_LOCALES = new Set([
  "en", "ar", "de", "es", "fr", "ja", "pt", "zh-Hans"
]);

const PADDLE_CONFIG = {
  environment: "production",
  configured: false,
  clientToken: "",
  monthlyPriceId: "",
  yearlyPriceId: ""
};

const STORE_ID_REGEX = /^RTL-[0-9A-F]{4}-[0-9A-F]{4}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SESSION_STORE_ID_KEY = "sb_checkout_store_id";
const SESSION_REF_ID_KEY = "sb_checkout_ref_id";
const SESSION_REF_EMAIL_KEY = "sb_checkout_ref_email";
const FX_CACHE_KEY = "sb_web_fx_rates_v1";

let paddleReady = false;
let liveFxRates = null;

function getPaddleLocale() {
  const siteLang = (typeof window.getSiteLang === "function")
    ? window.getSiteLang()
    : (document.documentElement.getAttribute("lang") || "en");
  if (siteLang === "zh") return "zh-Hans";
  return PADDLE_SUPPORTED_LOCALES.has(siteLang) ? siteLang : "en";
}

function encodeBase64UrlUtf8(str) {
  try {
    const bytes = new TextEncoder().encode(String(str || "").trim());
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  } catch (_) {
    return "";
  }
}

function decodeBase64UrlUtf8(token) {
  try {
    if (!token) return "";
    const b64 = String(token).replace(/-/g, "+").replace(/_/g, "/");
    const pad = "=".repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes).trim();
  } catch (_) {
    return "";
  }
}

function sanitizeStoreId(raw) {
  return String(raw || "").trim().toUpperCase();
}

function sanitizeEmail(raw) {
  const e = String(raw || "").trim().toLowerCase();
  return EMAIL_REGEX.test(e) ? e : "";
}

function formatLocalAmount(usdAmount, countryCode, rateOverride) {
  const info = COUNTRY_CURRENCY_INFO[countryCode] || COUNTRY_CURRENCY_INFO.US;
  const fx = Number(rateOverride) || (liveFxRates && Number(liveFxRates[info.code])) || info.fallbackFx || 1;
  const converted = usdAmount * fx;
  if (info.integer) {
    const rounded = Math.round(converted);
    return `${info.symbol}${rounded.toLocaleString(info.locale)}`;
  }
  return `${info.symbol}${converted.toFixed(2)}`;
}

function updateTrialCurrencyLabel(countryCode, paddleCurrencyCode) {
  const tEl = document.getElementById("web-price-trial");
  if (!tEl) return;
  let info = COUNTRY_CURRENCY_INFO[countryCode];
  if (!info && paddleCurrencyCode) {
    info = Object.values(COUNTRY_CURRENCY_INFO).find((c) => c.code === paddleCurrencyCode);
  }
  info = info || COUNTRY_CURRENCY_INFO.US;
  tEl.textContent = info.integer ? `${info.symbol}0` : `${info.symbol}0.00`;
}

async function ensureLiveFxRates() {
  if (liveFxRates) return liveFxRates;
  try {
    const cachedRaw = localStorage.getItem(FX_CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (parsed && parsed.rates && (Date.now() - (parsed.ts || 0) < 12 * 60 * 60 * 1000)) {
        liveFxRates = parsed.rates;
        return liveFxRates;
      }
    }
  } catch (_) {}

  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    if (res.ok) {
      const data = await res.json();
      if (data && data.rates) {
        liveFxRates = data.rates;
        try {
          localStorage.setItem(FX_CACHE_KEY, JSON.stringify({ ts: Date.now(), rates: liveFxRates }));
        } catch (_) {}
        return liveFxRates;
      }
    }
  } catch (_) {}
  return null;
}

async function loadPaddleConfig() {
  try {
    const res = await fetch("/.netlify/functions/paddle-config", {
      headers: { Accept: "application/json" }
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const cfg = await res.json();
    PADDLE_CONFIG.environment = cfg.environment || "production";
    PADDLE_CONFIG.configured = Boolean(cfg.configured && cfg.clientToken);
    PADDLE_CONFIG.clientToken = cfg.clientToken || "";
    PADDLE_CONFIG.monthlyPriceId = cfg.monthlyPriceId || "";
    PADDLE_CONFIG.yearlyPriceId = cfg.yearlyPriceId || "";
  } catch (e) {
    console.warn("Paddle config unavailable:", e);
  }
}

function initPaddleBilling() {
  if (typeof Paddle === "undefined" || !PADDLE_CONFIG.configured) return;
  try {
    if (PADDLE_CONFIG.environment === "sandbox" && Paddle.Environment) {
      Paddle.Environment.set("sandbox");
    }
    Paddle.Initialize({
      token: PADDLE_CONFIG.clientToken,
      pwCustomer: {},
      checkout: {
        settings: { displayMode: "overlay", theme: "dark", locale: getPaddleLocale() }
      },
      eventCallback: function (event) {
        if (event && event.name === "checkout.completed") {
          showStatusModal(
            "Payment Completed via Paddle!",
            "Thank you for subscribing to Smart Grocery & Retail POS. Your store-bound SB5 license key is on its way to your checkout email from license@smartbillinginvoice.in."
          );
        }
      }
    });
    paddleReady = true;
  } catch (err) {
    console.warn("Paddle init warning:", err);
  }
}

function showStatusModal(titleText, msgText, actionBtnConfig = null) {
  const modal = document.getElementById("modal-paddle-status");
  const title = document.getElementById("paddle-status-title");
  const msg = document.getElementById("paddle-status-msg");
  if (!modal || !title || !msg) return;

  title.textContent = titleText;
  msg.textContent = msgText;

  const prevBtn = document.getElementById("btn-paddle-status-continue");
  if (prevBtn) prevBtn.remove();

  if (actionBtnConfig && typeof actionBtnConfig.onClick === "function") {
    const footer = modal.querySelector(".flex.justify-end");
    if (footer) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "btn-paddle-status-continue";
      btn.className = "bg-amber-400 hover:bg-amber-300 text-slate-950 font-black px-4 py-2 rounded-xl cursor-pointer transition";
      btn.textContent = actionBtnConfig.label || "Continue";
      btn.addEventListener("click", () => {
        modal.classList.add("hidden");
        actionBtnConfig.onClick();
      });
      footer.prepend(btn);
    }
  }

  modal.classList.remove("hidden");
}

async function applyFxConvertedEstimate(selectedCountry) {
  const mEl = document.getElementById("web-price-monthly");
  const yEl = document.getElementById("web-price-yearly");
  const sEl = document.getElementById("web-price-yearly-sub");

  const cc = (selectedCountry && selectedCountry !== "AUTO" && COUNTRY_CURRENCY_INFO[selectedCountry])
    ? selectedCountry
    : "US";
  const info = COUNTRY_CURRENCY_INFO[cc];

  await ensureLiveFxRates();
  const hasLive = Boolean(liveFxRates && liveFxRates[info.code]);
  const monthlyStr = formatLocalAmount(BASE_USD.monthly, cc);
  const yearlyStr = formatLocalAmount(BASE_USD.yearly, cc);

  if (mEl) mEl.textContent = monthlyStr;
  if (yEl) yEl.textContent = yearlyStr;
  updateTrialCurrencyLabel(cc, info.code);

  if (sEl) {
    if (info.code === "USD") {
      sEl.textContent = "per year (Save 39% • ~$0.08/day • Live Paddle rate)";
    } else {
      const rateTag = hasLive ? `Live ${info.code} FX` : `Est. ${info.code}`;
      sEl.textContent = `per year (Save 39% • ${rateTag} • ~$28.99 USD via Paddle)`;
    }
  }
}

async function refreshLivePaddlePrices(selectedCountry) {
  const mEl = document.getElementById("web-price-monthly");
  const yEl = document.getElementById("web-price-yearly");
  const sEl = document.getElementById("web-price-yearly-sub");

  const requestedInfo = (selectedCountry && selectedCountry !== "AUTO")
    ? COUNTRY_CURRENCY_INFO[selectedCountry]
    : null;

  if (!paddleReady || typeof Paddle === "undefined" || !PADDLE_CONFIG.monthlyPriceId || !PADDLE_CONFIG.yearlyPriceId) {
    await applyFxConvertedEstimate(selectedCountry);
    return;
  }

  try {
    const req = {
      items: [
        { priceId: PADDLE_CONFIG.monthlyPriceId, quantity: 1 },
        { priceId: PADDLE_CONFIG.yearlyPriceId, quantity: 1 }
      ]
    };
    if (selectedCountry && selectedCountry !== "AUTO") {
      req.address = { countryCode: selectedCountry };
    }
    const preview = await Paddle.PricePreview(req);
    const items = preview?.data?.details?.lineItems || [];
    let monthlyFormatted = "";
    let yearlyFormatted = "";
    const currencyCode = preview?.data?.currencyCode || "";

    items.forEach((li) => {
      const pid = li?.price?.id;
      const formatted = li?.formattedTotals?.subtotal || li?.formattedTotals?.total || "";
      if (pid === PADDLE_CONFIG.monthlyPriceId) monthlyFormatted = formatted;
      if (pid === PADDLE_CONFIG.yearlyPriceId) yearlyFormatted = formatted;
    });

    // If user explicitly chose a non-USD country (like AE, BD, NP) where Paddle settles in USD,
    // show the live local FX equivalent with a transparent USD settlement note instead of raw USD.
    if (requestedInfo && requestedInfo.code !== "USD" && currencyCode === "USD") {
      await applyFxConvertedEstimate(selectedCountry);
      return;
    }

    if (mEl && monthlyFormatted) mEl.textContent = monthlyFormatted;
    if (yEl && yearlyFormatted) yEl.textContent = yearlyFormatted;
    updateTrialCurrencyLabel(selectedCountry, currencyCode);

    if (sEl && yearlyFormatted) {
      sEl.textContent = `per year (Save 39% • Live ${currencyCode || "local"} Paddle rate)`;
    }
  } catch (err) {
    console.warn("Paddle PricePreview fallback to live FX:", err);
    await applyFxConvertedEstimate(selectedCountry);
  }
}

function captureUrlAndSessionParams() {
  const params = new URLSearchParams(window.location.search || "");
  const urlStoreId = sanitizeStoreId(params.get("storeId") || params.get("store_id") || "");
  const urlRef = sanitizeStoreId(params.get("ref") || params.get("referredBy") || "");
  const urlRc = params.get("rc") || "";
  const decodedRefEmail = sanitizeEmail(decodeBase64UrlUtf8(urlRc) || params.get("refEmail") || "");
  const urlPlan = String(params.get("plan") || "").trim().toLowerCase();
  const urlCountry = String(params.get("country") || "").trim().toUpperCase();

  try {
    if (STORE_ID_REGEX.test(urlStoreId)) sessionStorage.setItem(SESSION_STORE_ID_KEY, urlStoreId);
    if (STORE_ID_REGEX.test(urlRef)) sessionStorage.setItem(SESSION_REF_ID_KEY, urlRef);
    if (decodedRefEmail) sessionStorage.setItem(SESSION_REF_EMAIL_KEY, decodedRefEmail);
  } catch (_) {}

  let storedId = "";
  let storedRef = "";
  try {
    storedId = sanitizeStoreId(sessionStorage.getItem(SESSION_STORE_ID_KEY) || "");
    storedRef = sanitizeStoreId(sessionStorage.getItem(SESSION_REF_ID_KEY) || "");
  } catch (_) {}

  const storeInp = document.getElementById("paddle-store-id-input");
  const refInp = document.getElementById("paddle-referred-by-input");
  const curSel = document.getElementById("pricing-currency-select");
  if (storeInp && !storeInp.value && (urlStoreId || storedId)) {
    storeInp.value = urlStoreId || storedId;
  }
  if (refInp && !refInp.value && (urlRef || storedRef)) {
    refInp.value = urlRef || storedRef;
  }
  if (curSel && urlCountry) {
    const mapped = urlCountry === "EU" ? "DE" : urlCountry;
    if (COUNTRY_CURRENCY_INFO[mapped]) curSel.value = mapped;
  }

  return { urlStoreId: urlStoreId || storedId, urlRef: urlRef || storedRef, urlPlan };
}

function getEffectiveCheckoutCustomData() {
  const storeInp = document.getElementById("paddle-store-id-input");
  const refInp = document.getElementById("paddle-referred-by-input");
  const storeId = sanitizeStoreId(storeInp ? storeInp.value : "");
  let referredBy = sanitizeStoreId(refInp ? refInp.value : "");
  let referrerEmail = "";

  try {
    if (STORE_ID_REGEX.test(storeId)) sessionStorage.setItem(SESSION_STORE_ID_KEY, storeId);
    if (STORE_ID_REGEX.test(referredBy)) sessionStorage.setItem(SESSION_REF_ID_KEY, referredBy);
    referrerEmail = sanitizeEmail(sessionStorage.getItem(SESSION_REF_EMAIL_KEY) || "");
  } catch (_) {}

  // Strict Self-Referral Guard: never pass referredBy if it equals buyer's own storeId
  if (referredBy && storeId && referredBy === storeId) {
    referredBy = "";
    referrerEmail = "";
  }

  const customData = {};
  if (STORE_ID_REGEX.test(storeId)) customData.storeId = storeId;
  if (STORE_ID_REGEX.test(referredBy)) {
    customData.referredBy = referredBy;
    if (referrerEmail) customData.referrerEmail = referrerEmail;
  }
  return { storeId, referredBy, referrerEmail, customData };
}

function openPaddleOverlay(planType) {
  if (!paddleReady || typeof Paddle === "undefined") {
    showStatusModal(
      "Checkout Initializing",
      "Paddle Billing is loading or temporarily unavailable. Please refresh the page or email smartpocketledger@gmail.com for assistance."
    );
    return;
  }

  const priceId = planType === "monthly" ? PADDLE_CONFIG.monthlyPriceId : PADDLE_CONFIG.yearlyPriceId;
  if (!priceId) {
    showStatusModal("Plan Unavailable", "This subscription price ID is not configured yet.");
    return;
  }

  const { storeId, customData } = getEffectiveCheckoutCustomData();
  const currencySel = document.getElementById("pricing-currency-select");
  const chosenCountry = currencySel ? currencySel.value : "AUTO";

  const launch = () => {
    try {
      const opts = {
        items: [{ priceId, quantity: 1 }],
        settings: {
          displayMode: "overlay",
          theme: "dark",
          locale: getPaddleLocale()
        }
      };
      if (chosenCountry && chosenCountry !== "AUTO" && COUNTRY_CURRENCY_INFO[chosenCountry]) {
        opts.customer = { address: { countryCode: chosenCountry } };
      }
      if (Object.keys(customData).length > 0) {
        opts.customData = customData;
      }
      Paddle.Checkout.open(opts);
    } catch (err) {
      showStatusModal("Checkout Error", "Unable to open Paddle Checkout: " + (err?.message || "Unknown error"));
    }
  };

  // Gently remind buyer to paste Store ID for instant automated key email, while still allowing checkout
  if (!STORE_ID_REGEX.test(storeId)) {
    showStatusModal(
      "Add Your Store ID for Instant Key Delivery",
      "For automatic 1-second SB5 license key delivery, paste your Store ID (RTL-XXXX-XXXX) from the POS app's Plans screen first. Or continue anyway and we will email you to link it manually.",
      { label: "Continue Without Store ID →", onClick: launch }
    );
    return;
  }

  launch();
}

function wireReferralLinkBuilder() {
  const btn = document.getElementById("btn-copy-ref-link");
  const sidInp = document.getElementById("ref-link-store-id");
  const emailInp = document.getElementById("ref-link-email");
  if (!btn || !sidInp) return;

  btn.addEventListener("click", async () => {
    const sid = sanitizeStoreId(sidInp.value);
    const email = sanitizeEmail(emailInp ? emailInp.value : "");

    if (!STORE_ID_REGEX.test(sid)) {
      showStatusModal(
        "Enter Valid Store ID",
        "Please enter your exact Store Activation ID in the format RTL-XXXX-XXXX (found in your POS app under Plans / Manage Subscription)."
      );
      sidInp.focus();
      return;
    }

    if (emailInp && emailInp.value.trim() && !email) {
      showStatusModal("Check Email Address", "Please enter a valid email address so your stackable +30-day SB5-BONUS30 keys can be emailed automatically.");
      emailInp.focus();
      return;
    }

    let refUrl = `https://smartbillinginvoice.in/pricing.html?ref=${encodeURIComponent(sid)}`;
    if (email) {
      refUrl += `&rc=${encodeURIComponent(encodeBase64UrlUtf8(email))}`;
    }

    try {
      await navigator.clipboard.writeText(refUrl);
      const orig = btn.textContent;
      btn.textContent = "Copied!";
      setTimeout(() => { btn.textContent = orig; }, 2200);
    } catch (_) {
      showStatusModal("Your Personal Referral Link", refUrl);
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const { urlStoreId, urlPlan } = captureUrlAndSessionParams();
  wireReferralLinkBuilder();

  const closeModalBtn = document.getElementById("btn-close-paddle-status");
  if (closeModalBtn) {
    closeModalBtn.addEventListener("click", () => {
      document.getElementById("modal-paddle-status")?.classList.add("hidden");
    });
  }

  const currencySel = document.getElementById("pricing-currency-select");
  if (currencySel) {
    currencySel.addEventListener("change", () => refreshLivePaddlePrices(currencySel.value));
  }

  document.getElementById("btn-paddle-monthly")?.addEventListener("click", () => openPaddleOverlay("monthly"));
  document.getElementById("btn-paddle-yearly")?.addEventListener("click", () => openPaddleOverlay("yearly"));

  await loadPaddleConfig();
  initPaddleBilling();
  await refreshLivePaddlePrices(currencySel ? currencySel.value : "AUTO");

  // Auto-open checkout if redirected directly from POS app with valid storeId & plan
  if (STORE_ID_REGEX.test(urlStoreId) && (urlPlan === "monthly" || urlPlan === "yearly")) {
    setTimeout(() => openPaddleOverlay(urlPlan), 350);
  }
});
