const BASE_USD_FALLBACK = {
  monthly: "$3.99",
  yearly: "$28.99",
  sub: "per year (Save 39% • Live local currency at checkout)"
};

const PADDLE_CONFIG = {
  environment: "production",
  configured: false,
  clientToken: "",
  monthlyPriceId: "",
  yearlyPriceId: ""
};

const STORE_ID_REGEX = /^RTL-[0-9A-F]{4}-[0-9A-F]{4}$/;
const SESSION_STORE_ID_KEY = "sb_checkout_store_id";
const SESSION_REF_ID_KEY = "sb_checkout_ref_id";

let paddleReady = false;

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
      checkout: {
        settings: { displayMode: "overlay", theme: "dark", locale: "en" }
      },
      eventCallback: function (event) {
        if (!event || !event.name) return;
        if (event.name === "checkout.completed") {
          showStatusModal(
            "Payment Completed via Paddle!",
            "Thank you for subscribing to Smart Grocery & Retail POS. Your store-bound SB5 license key will be delivered to your checkout email shortly."
          );
        } else if (event.name === "checkout.error") {
          const detail = event.detail || event.error?.detail || "Unable to open Paddle Checkout. Please verify your domain approval and price configuration in Paddle.";
          console.error("Paddle checkout.error:", event);
          showStatusModal("Paddle Checkout Error", detail);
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

  // Remove any previously injected temporary action button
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

async function refreshLivePaddlePrices(selectedCountry) {
  const mEl = document.getElementById("web-price-monthly");
  const yEl = document.getElementById("web-price-yearly");
  const sEl = document.getElementById("web-price-yearly-sub");

  if (!paddleReady || typeof Paddle === "undefined" || !PADDLE_CONFIG.monthlyPriceId || !PADDLE_CONFIG.yearlyPriceId) {
    if (mEl) mEl.textContent = BASE_USD_FALLBACK.monthly;
    if (yEl) yEl.textContent = BASE_USD_FALLBACK.yearly;
    if (sEl) sEl.textContent = BASE_USD_FALLBACK.sub;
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
    const res = await Paddle.PricePreview(req);
    const details = res?.data?.details?.lineItems || [];
    const detectedCountry = res?.data?.address?.countryCode || (selectedCountry !== "AUTO" ? selectedCountry : "Local");
    const currencyCode = res?.data?.currencyCode || "";
    const mItem = details.find((li) => li.price?.id === PADDLE_CONFIG.monthlyPriceId);
    const yItem = details.find((li) => li.price?.id === PADDLE_CONFIG.yearlyPriceId);
    if (mEl && mItem?.formattedTotals) {
      mEl.textContent = mItem.formattedTotals.total || mItem.formattedTotals.subtotal;
    }
    if (yEl && yItem?.formattedTotals) {
      yEl.textContent = yItem.formattedTotals.total || yItem.formattedTotals.subtotal;
    }
    if (sEl) sEl.textContent = `per year (${detectedCountry}${currencyCode ? " • " + currencyCode : ""} live Paddle rate • Save 39%)`;
  } catch (e) {
    console.warn("Paddle PricePreview fallback:", e);
    if (mEl) mEl.textContent = BASE_USD_FALLBACK.monthly;
    if (yEl) yEl.textContent = BASE_USD_FALLBACK.yearly;
    if (sEl) sEl.textContent = BASE_USD_FALLBACK.sub;
  }
}

function launchPaddleCheckout(planType, storeId, referredBy) {
  const priceId = planType === "monthly" ? PADDLE_CONFIG.monthlyPriceId : PADDLE_CONFIG.yearlyPriceId;

  if (paddleReady && typeof Paddle !== "undefined" && priceId) {
    // Note: Paddle.js v2 rejects customer.address without customer.email or customer.id;
    // Paddle Checkout automatically detects country & INR/UPI from IP or buyer's country selection.
    const payload = { items: [{ priceId, quantity: 1 }] };
    if (storeId || referredBy) {
      payload.customData = {};
      if (storeId) payload.customData.storeActivationId = storeId;
      if (referredBy) payload.customData.referredByStoreId = referredBy;
    }
    Paddle.Checkout.open(payload);
  } else {
    showStatusModal(
      "Paddle Checkout Unavailable",
      PADDLE_CONFIG.configured
        ? "Unable to load Paddle Checkout right now. Please check your internet connection and try again."
        : "Online checkout is not available yet. Please contact smartpocketledger@gmail.com to subscribe."
    );
  }
}

function openPaddlePlanCheckout(planType, skipEmptyStoreGuard = false) {
  const storeInput = document.getElementById("paddle-store-id-input");
  const storeId = (storeInput?.value || "").trim().toUpperCase();
  const referredBy = (document.getElementById("paddle-referred-by-input")?.value || "").trim().toUpperCase();
  const selectedCountry = document.getElementById("pricing-currency-select")?.value || "AUTO";

  if (storeId && !STORE_ID_REGEX.test(storeId)) {
    showStatusModal(
      "Check Your Store Activation ID",
      `The Store ID "${storeId}" does not match the format RTL-XXXX-XXXX. Please copy it from your POS app (or leave it blank to receive your key manually).`
    );
    return;
  }

  // Empty Store ID Guard: nudge buyers to paste their Store ID for instant automated SB5 delivery,
  // while still offering a 1-click "Continue Anyway" button so no sale is ever blocked.
  if (!storeId && !skipEmptyStoreGuard) {
    showStatusModal(
      "Add Your Store ID for Instant SB5 Key Delivery",
      "For automatic instant email delivery of your SB5 license key, open the POS app, copy your Store ID (RTL-XXXX-XXXX) from the Subscription screen, and paste it in the 'Your Store ID' box first. Or continue now and we will email your key after verifying your Store ID.",
      {
        label: "Continue to Checkout Anyway →",
        onClick: () => launchPaddleCheckout(planType, "", referredBy)
      }
    );
    if (storeInput) storeInput.focus();
    return;
  }

  if (storeId) {
    try { sessionStorage.setItem(SESSION_STORE_ID_KEY, storeId); } catch (_) {}
  }
  launchPaddleCheckout(planType, storeId, referredBy);
}

function hydrateCheckoutParamsFromUrlAndSession() {
  const params = new URLSearchParams(window.location.search);

  // 1. Store Activation ID (?storeId=RTL-XXXX-XXXX or ?storeActivationId=...)
  const urlStoreId = (params.get("storeId") || params.get("storeActivationId") || "").trim().toUpperCase();
  let savedStoreId = "";
  try { savedStoreId = (sessionStorage.getItem(SESSION_STORE_ID_KEY) || "").trim().toUpperCase(); } catch (_) {}

  const activeStoreId = STORE_ID_REGEX.test(urlStoreId)
    ? urlStoreId
    : (STORE_ID_REGEX.test(savedStoreId) ? savedStoreId : "");

  const storeInput = document.getElementById("paddle-store-id-input");
  if (activeStoreId && storeInput) {
    storeInput.value = activeStoreId;
    try { sessionStorage.setItem(SESSION_STORE_ID_KEY, activeStoreId); } catch (_) {}
    storeInput.classList.add("ring-2", "ring-emerald-400");
    if (!document.getElementById("store-id-linked-badge")) {
      const badge = document.createElement("span");
      badge.id = "store-id-linked-badge";
      badge.className = "text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full whitespace-nowrap";
      badge.textContent = "✓ Linked from POS";
      storeInput.parentElement?.appendChild(badge);
    }
  }

  // Persist manual Store ID edits across index.html <-> pricing.html navigation
  storeInput?.addEventListener("change", () => {
    const val = (storeInput.value || "").trim().toUpperCase();
    storeInput.value = val;
    if (STORE_ID_REGEX.test(val)) {
      try { sessionStorage.setItem(SESSION_STORE_ID_KEY, val); } catch (_) {}
    }
  });

  // 2. Referral Store ID (?ref=RTL-XXXX-XXXX)
  const urlRef = (params.get("ref") || "").trim().toUpperCase();
  let savedRef = "";
  try { savedRef = (sessionStorage.getItem(SESSION_REF_ID_KEY) || "").trim().toUpperCase(); } catch (_) {}
  const activeRef = urlRef || savedRef;
  const refInput = document.getElementById("paddle-referred-by-input");
  if (activeRef && refInput) {
    refInput.value = activeRef;
    try { sessionStorage.setItem(SESSION_REF_ID_KEY, activeRef); } catch (_) {}
  }

  // 3. Optional ?country=IN deep link from POS app (locks local currency & UPI AutoPay)
  const urlCountry = (params.get("country") || "").trim().toUpperCase();
  const curSelect = document.getElementById("pricing-currency-select");
  if (/^[A-Z]{2}$/.test(urlCountry) && curSelect) {
    const hasOpt = Array.from(curSelect.options || []).some((opt) => opt.value === urlCountry);
    if (hasOpt) curSelect.value = urlCountry;
  }

  // 4. Optional ?plan=monthly or ?plan=yearly deep link from POS app
  const urlPlan = (params.get("plan") || "").trim().toLowerCase();
  if (urlPlan === "monthly" || urlPlan === "yearly") {
    const pricingSection = document.getElementById("pricing");
    if (pricingSection) {
      setTimeout(() => pricingSection.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    }
    const targetBtn = document.getElementById(urlPlan === "monthly" ? "btn-paddle-monthly" : "btn-paddle-yearly");
    if (targetBtn) {
      targetBtn.classList.add("ring-4", "ring-emerald-400/70");
    }
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  hydrateCheckoutParamsFromUrlAndSession();

  await loadPaddleConfig();
  initPaddleBilling();
  const curSelect = document.getElementById("pricing-currency-select");
  refreshLivePaddlePrices(curSelect ? curSelect.value : "AUTO");
  curSelect?.addEventListener("change", () => refreshLivePaddlePrices(curSelect.value));

  // Auto-open Paddle Checkout immediately when arriving from POS app with Store ID + Plan
  const params = new URLSearchParams(window.location.search);
  const deepPlan = (params.get("plan") || "").trim().toLowerCase();
  const deepStore = (params.get("storeId") || params.get("storeActivationId") || "").trim().toUpperCase();
  if ((deepPlan === "monthly" || deepPlan === "yearly") && STORE_ID_REGEX.test(deepStore) && paddleReady) {
    setTimeout(() => openPaddlePlanCheckout(deepPlan, true), 250);
  }

  document.getElementById("btn-paddle-monthly")?.addEventListener("click", () => openPaddlePlanCheckout("monthly"));
  document.getElementById("btn-paddle-yearly")?.addEventListener("click", () => openPaddlePlanCheckout("yearly"));
  document.getElementById("btn-close-paddle-status")?.addEventListener("click", () => {
    document.getElementById("modal-paddle-status")?.classList.add("hidden");
  });

  const copyBtn = document.getElementById("btn-copy-ref-link");
  copyBtn?.addEventListener("click", () => {
    const sid = (document.getElementById("ref-link-store-id")?.value || "").trim().toUpperCase();
    const link = sid ? `https://smartbillinginvoice.in/?ref=${encodeURIComponent(sid)}` : "https://smartbillinginvoice.in/";
    navigator.clipboard?.writeText(link);
    copyBtn.textContent = "Copied!";
    setTimeout(() => { copyBtn.textContent = "Copy Referral Link"; }, 2000);
  });
});
