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
      pwCustomer: {},
      checkout: {
        settings: { displayMode: "overlay", theme: "dark", locale: "en" }
      },
      eventCallback: function (event) {
        if (event && event.name === "checkout.completed") {
          showStatusModal(
            "Payment Completed via Paddle!",
            "Thank you for subscribing to Smart Grocery & Retail POS. Your store-bound SB4 license key will be delivered to your checkout email shortly."
          );
        }
      }
    });
    paddleReady = true;
  } catch (err) {
    console.warn("Paddle init warning:", err);
  }
}

function showStatusModal(titleText, msgText) {
  const modal = document.getElementById("modal-paddle-status");
  const title = document.getElementById("paddle-status-title");
  const msg = document.getElementById("paddle-status-msg");
  if (modal && title && msg) {
    title.textContent = titleText;
    msg.textContent = msgText;
    modal.classList.remove("hidden");
  }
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
    if (mEl && mItem?.formattedTotals) mEl.textContent = mItem.formattedTotals.subtotal;
    if (yEl && yItem?.formattedTotals) yEl.textContent = yItem.formattedTotals.subtotal;
    if (sEl) sEl.textContent = `per year (${detectedCountry}${currencyCode ? " • " + currencyCode : ""} live Paddle rate • Save 39%)`;
  } catch (e) {
    console.warn("Paddle PricePreview fallback:", e);
    if (mEl) mEl.textContent = BASE_USD_FALLBACK.monthly;
    if (yEl) yEl.textContent = BASE_USD_FALLBACK.yearly;
    if (sEl) sEl.textContent = BASE_USD_FALLBACK.sub;
  }
}

function openPaddlePlanCheckout(planType) {
  const priceId = planType === "monthly" ? PADDLE_CONFIG.monthlyPriceId : PADDLE_CONFIG.yearlyPriceId;
  const storeId = (document.getElementById("paddle-store-id-input")?.value || "").trim().toUpperCase();
  const referredBy = (document.getElementById("paddle-referred-by-input")?.value || "").trim().toUpperCase();
  const selectedCountry = document.getElementById("pricing-currency-select")?.value || "AUTO";

  const storeIdRegex = /^RTL-[0-9A-F]{4}-[0-9A-F]{4}$/;
  if (storeId && !storeIdRegex.test(storeId)) {
    showStatusModal(
      "Check Your Store Activation ID",
      `The Store ID "${storeId}" does not match the format RTL-XXXX-XXXX. Please copy it from your POS app (or leave it blank to receive it manually).`
    );
    return;
  }

  if (paddleReady && typeof Paddle !== "undefined" && priceId) {
    const payload = { items: [{ priceId, quantity: 1 }] };
    if (selectedCountry && selectedCountry !== "AUTO") {
      payload.customer = { address: { countryCode: selectedCountry } };
    }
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

document.addEventListener("DOMContentLoaded", async () => {
  await loadPaddleConfig();
  initPaddleBilling();
  const curSelect = document.getElementById("pricing-currency-select");
  refreshLivePaddlePrices(curSelect ? curSelect.value : "AUTO");
  curSelect?.addEventListener("change", () => refreshLivePaddlePrices(curSelect.value));

  document.getElementById("btn-paddle-monthly")?.addEventListener("click", () => openPaddlePlanCheckout("monthly"));
  document.getElementById("btn-paddle-yearly")?.addEventListener("click", () => openPaddlePlanCheckout("yearly"));
  document.getElementById("btn-close-paddle-status")?.addEventListener("click", () => {
    document.getElementById("modal-paddle-status")?.classList.add("hidden");
  });

  const params = new URLSearchParams(window.location.search);
  const ref = (params.get("ref") || "").trim().toUpperCase();
  const refInput = document.getElementById("paddle-referred-by-input");
  if (ref && refInput) refInput.value = ref;

  const copyBtn = document.getElementById("btn-copy-ref-link");
  copyBtn?.addEventListener("click", () => {
    const sid = (document.getElementById("ref-link-store-id")?.value || "").trim().toUpperCase();
    const link = sid ? `https://smartbillinginvoice.in/?ref=${encodeURIComponent(sid)}` : "https://smartbillinginvoice.in/";
    navigator.clipboard?.writeText(link);
    copyBtn.textContent = "Copied!";
    setTimeout(() => { copyBtn.textContent = "Copy Referral Link"; }, 2000);
  });
});
