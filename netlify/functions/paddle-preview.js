/**
 * CORS-enabled Paddle Price Preview proxy for smartretailergrocery.netlify.app
 * Endpoint: /.netlify/functions/paddle-preview?country=IN
 */
const { PADDLE_API_BASE, MONTHLY_PRICE_ID, YEARLY_PRICE_ID, getApiKey } = require("../lib/paddle");

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json"
};

const ZERO_DECIMAL_CURRENCIES = new Set([
  "BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA",
  "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"
]);

function parseAmount(item, currencyCode, field = "total") {
  const raw = item?.totals?.[field] ?? item?.totals?.total ?? item?.totals?.subtotal ?? 0;
  const minor = Number(raw);
  if (!Number.isFinite(minor)) return 0;
  if (ZERO_DECIMAL_CURRENCIES.has(String(currencyCode || "").toUpperCase())) {
    return Math.round(minor);
  }
  return Number((minor / 100).toFixed(2));
}

exports.handler = async function (event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS_HEADERS, body: "" };
  }
  if (event.httpMethod && event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
      body: JSON.stringify({ ok: false, error: "Method Not Allowed" })
    };
  }

  const rawCountry = String(event.queryStringParameters?.country || "US").trim().toUpperCase();
  const country = /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : "US";

  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      statusCode: 503,
      headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
      body: JSON.stringify({ ok: false, error: "Pricing service not configured" })
    };
  }

  try {
    const res = await fetch(`${PADDLE_API_BASE}/pricing-preview`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        items: [
          { price_id: MONTHLY_PRICE_ID, quantity: 1 },
          { price_id: YEARLY_PRICE_ID, quantity: 1 }
        ],
        address: { country_code: country }
      }),
      signal: AbortSignal.timeout(5000)
    });

    if (!res.ok) {
      console.error(`Paddle pricing-preview failed (${res.status}) for country ${country}`);
      return {
        statusCode: res.status >= 500 ? 502 : res.status,
        headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
        body: JSON.stringify({ ok: false, error: "Unable to fetch localized pricing" })
      };
    }

    const json = await res.json();
    const data = json?.data || {};
    const currencyCode = data.currency_code || "USD";
    const items = Array.isArray(data.details?.line_items) ? data.details.line_items : [];
    const mItem = items.find((li) => li.price?.id === MONTHLY_PRICE_ID);
    const yItem = items.find((li) => li.price?.id === YEARLY_PRICE_ID);

    const monthlyFormatted = mItem?.formatted_totals?.total || mItem?.formatted_totals?.subtotal || "$3.99";
    const yearlyFormatted = yItem?.formatted_totals?.total || yItem?.formatted_totals?.subtotal || "$28.99";
    const monthlyNum = mItem ? parseAmount(mItem, currencyCode, "total") : 3.99;
    const yearlyNum = yItem ? parseAmount(yItem, currencyCode, "total") : 28.99;

    return {
      statusCode: 200,
      headers: { ...CORS_HEADERS, "Cache-Control": "public, max-age=300" },
      body: JSON.stringify({
        ok: true,
        countryCode: country,
        currencyCode,
        monthly: monthlyFormatted,
        yearly: yearlyFormatted,
        monthlyTotal: monthlyFormatted,
        yearlyTotal: yearlyFormatted,
        monthlySubtotal: mItem?.formatted_totals?.subtotal || monthlyFormatted,
        yearlySubtotal: yItem?.formatted_totals?.subtotal || yearlyFormatted,
        monthlyNum,
        yearlyNum,
        monthlyTotalNum: monthlyNum,
        yearlyTotalNum: yearlyNum
      })
    };
  } catch (err) {
    console.error("paddle-preview error:", err.message);
    return {
      statusCode: 500,
      headers: { ...CORS_HEADERS, "Cache-Control": "no-store" },
      body: JSON.stringify({ ok: false, error: "Internal pricing error" })
    };
  }
};

exports._test = { parseAmount };
