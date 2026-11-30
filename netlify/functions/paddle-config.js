/**
 * Public Paddle.js configuration for the website.
 * Endpoint: /.netlify/functions/paddle-config
 */

const { IS_SANDBOX, MONTHLY_PRICE_ID, YEARLY_PRICE_ID, getClientToken } = require("../lib/paddle");

const BASE_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json"
};

exports.handler = async function (event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: BASE_HEADERS, body: "" };
  }
  if (event.httpMethod && event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      headers: { ...BASE_HEADERS, "Cache-Control": "no-store" },
      body: JSON.stringify({ error: "Method Not Allowed" })
    };
  }

  const clientToken = getClientToken();
  if (!clientToken) {
    console.warn("PADDLE_CLIENT_TOKEN missing or invalid; checkout disabled.");
  }

  return {
    statusCode: 200,
    headers: {
      ...BASE_HEADERS,
      "Cache-Control": clientToken ? "public, max-age=300" : "no-store"
    },
    body: JSON.stringify({
      environment: IS_SANDBOX ? "sandbox" : "production",
      configured: Boolean(clientToken),
      clientToken,
      monthlyPriceId: MONTHLY_PRICE_ID,
      yearlyPriceId: YEARLY_PRICE_ID
    })
  };
};
