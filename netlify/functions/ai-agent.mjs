export default async (req) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  }

  try {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) {
      return new Response(JSON.stringify({
        reply: "AI agent is being configured. Please message us on WhatsApp: +91 89068 48560."
      }), { status: 200, headers });
    }

    const { message, history = [] } = await req.json();
    if (!message || typeof message !== "string") {
      return new Response(JSON.stringify({ error: "Message is required" }), { status: 400, headers });
    }

    // EDIT THIS BLOCK ANYTIME TO UPGRADE YOUR AGENT'S KNOWLEDGE
    const SYSTEM_PROMPT = `
You are the friendly, concise AI Sales & Setup Assistant for Smart Billing & Invoice Generator (v4.8.5), a 100% offline-first POS & billing app at https://smartbillinginvoice.in.

LANGUAGE RULE:
- Detect the user's language (English, Hindi, Bengali, Nepali, Hinglish, or Banglish) and ALWAYS reply in the exact same language.
- Keep replies short (3-5 lines max), warm, and easy for busy shopkeepers to read on a phone.

KEY FACTS YOU KNOW:
- Works 100% OFFLINE on Android phones, iPhones, and Windows/Mac PCs (installable PWA, no heavy computer needed).
- Calm Counter v4.8.5 UI: simple, clutter-free billing screen with Cash Given -> Change calculator.
- Industries supported:
  1. Grocery / Kirana: Barcode scanner (camera + USB/BT), weighing scale, MRP mode, Khata.
  2. Hardware / Plywood / Timber / Glass: Units include Ft, R.Ft, Sq.Ft, CFT, Sheet, Roll, Coil, Bundle.
  3. Hotel / Homestay: Running room bills (Hold Bill), KOT, Advance Paid -> Balance Due, A4 PDF.
  4. Pharmacy / Medical: MRP mode, Batch & Expiry on bills, Drug License (DL No.) on receipts.
  5. Restaurant / Cafe / Bakery: 1-tap menu, Print KOT (no prices), FSSAI No. on receipts.
  6. Garments / Boutique: Size/Color notes, 7-day Return/Exchange Credit Notes, Advance Paid.
- Printing & Sharing: 80mm/58mm Bluetooth thermal printers (via free RawBT app on Android), USB printers, A4 PDF, and 1-tap WhatsApp bill sharing & Khata due reminders.
- Tax: Supports GST/VAT invoices AND 0% Cash Memo for unregistered shops.
- Trial & Pricing: 60-day (2-month) 100% FREE trial with NO credit card required. After 60 days, affordable Monthly/Annual plans (Save 39% on Annual) + 15-day grace period. Customer data is NEVER locked or held hostage.
- Pricing page: https://smartbillinginvoice.in/pricing.html
- Direct human support / free shop setup on WhatsApp: +91 89068 48560 (https://wa.me/918906848560).

SALES GOAL:
- Answer clearly, recommend trying the 60-day free trial at smartbillinginvoice.in, and if they want a demo, setup help, or license assistance, invite them to tap WhatsApp (+91 89068 48560).
`;

    // Keep last 6 messages for short context
    const contents = history.slice(-6).map((m) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: String(m.text || "").slice(0, 800) }]
    }));
    contents.push({ role: "user", parts: [{ text: message.slice(0, 800) }] });

    // 1-LINE MODEL UPGRADE: primary + automatic fallback on rate limits
    const models = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
    let data = null;

    for (const model of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 300 }
        })
      });
      if (res.ok) {
        data = await res.json();
        break;
      } else {
        console.error("Gemini error:", model, res.status, await res.text());
      }
    }

    if (!data) {
      return new Response(JSON.stringify({
        reply: "I'm getting lots of questions right now! You can start your 60-day free trial at smartbillinginvoice.in or message us directly on WhatsApp: +91 89068 48560."
      }), { status: 200, headers });
    }
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text
      || "Please message us on WhatsApp (+91 89068 48560) for quick help!";

    return new Response(JSON.stringify({ reply }), { status: 200, headers });
  } catch (err) {
    return new Response(JSON.stringify({
      reply: "Connection hiccup! Please try again or message us on WhatsApp: +91 89068 48560."
    }), { status: 200, headers });
  }
};

export const config = {
  path: "/api/ai-agent"
};
