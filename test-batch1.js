const assert = require("assert");
const crypto = require("crypto");
const webhook = require("./netlify/functions/paddle-webhook");
const preview = require("./netlify/functions/paddle-preview");

// 1. Test HMAC signature verification
const secret = "pdl_ntfset_testsecret123";
const body = JSON.stringify({ event_type: "transaction.completed" });
const ts = Math.floor(Date.now() / 1000);
const h1 = crypto.createHmac("sha256", secret).update(`${ts}:${body}`).digest("hex");
assert.strictEqual(webhook._test.verifyPaddleSignature(body, `ts=${ts};h1=${h1}`, secret), true, "Valid sig failed");
assert.strictEqual(webhook._test.verifyPaddleSignature(body, `ts=${ts};h1=bad`, secret), false, "Invalid sig passed");

// 2. Test IP allowlist
assert.strictEqual(webhook._test.ipInCidrs("34.194.127.46", ["34.194.127.46/32"]), true, "Allowed IP failed");
assert.strictEqual(webhook._test.ipInCidrs("1.2.3.4", ["34.194.127.46/32"]), false, "Blocked IP passed");

// 3. Test detectPlan unknown fallback
assert.strictEqual(webhook._test.detectPlan({ items: [{ price_id: "pri_unknown" }] }), null, "Unknown plan should be null");

// 4. Test HTML escaping
assert.strictEqual(webhook._test.escapeHtml("<script>alert(1)</script>"), "&lt;script&gt;alert(1)&lt;/script&gt;");

// 5. Test zero-decimal currency parsing
assert.strictEqual(preview._test.parseAmount({ totals: { subtotal: "500" } }, "JPY"), 500, "JPY should not divide by 100");
assert.strictEqual(preview._test.parseAmount({ totals: { subtotal: "399" } }, "USD"), 3.99, "USD should divide by 100");

console.log("All Batch 1 tests passed!");
