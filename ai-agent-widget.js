(function () {
  if (document.getElementById("sb-ai-btn")) return;

  const WA_LINK = "https://wa.me/918906848560?text=" + encodeURIComponent("Hi, I visited smartbillinginvoice.in and want help setting up Smart Billing for my shop.");
  const history = [];

  const style = document.createElement("style");
  style.textContent = `
    #sb-ai-btn { position:fixed; bottom:74px; right:16px; z-index:99998; background:#0d9488; color:#fff; border:none; border-radius:999px; padding:12px 18px; font:700 14px/1 system-ui,sans-serif; box-shadow:0 8px 24px rgba(13,148,136,.35); cursor:pointer; display:flex; align-items:center; gap:8px; }
    #sb-ai-box { display:none; position:fixed; bottom:74px; right:16px; z-index:99999; width:calc(100vw - 32px); max-width:360px; height:480px; max-height:calc(100vh - 100px); background:#fff; border-radius:18px; box-shadow:0 16px 40px rgba(15,23,42,.28); border:1px solid #e2e8f0; flex-direction:column; overflow:hidden; font-family:system-ui,sans-serif; }
    #sb-ai-box.open { display:flex; }
    .sb-ai-head { background:#0f172a; color:#fff; padding:12px 14px; display:flex; justify-content:space-between; align-items:center; }
    .sb-ai-head strong { font-size:14px; display:block; }
    .sb-ai-head small { font-size:11px; color:#5eead4; }
    .sb-ai-close { background:none; border:none; color:#cbd5e1; font-size:22px; cursor:pointer; }
    #sb-ai-msgs { flex:1; padding:12px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; background:#f8fafc; font-size:13px; }
    .sb-m { max-width:85%; padding:9px 12px; border-radius:14px; line-height:1.45; white-space:pre-wrap; word-wrap:break-word; }
    .sb-m.bot { background:#fff; color:#0f172a; border:1px solid #e2e8f0; align-self:flex-start; }
    .sb-m.user { background:#0d9488; color:#fff; align-self:flex-end; }
    .sb-ai-quick { display:flex; gap:6px; padding:6px 10px; overflow-x:auto; background:#fff; border-top:1px solid #e2e8f0; }
    .sb-ai-quick button { white-space:nowrap; font-size:11px; padding:5px 10px; border-radius:999px; border:1px solid #cbd5e1; background:#f1f5f9; color:#0f172a; cursor:pointer; }
    .sb-ai-form { display:flex; gap:6px; padding:8px 10px; background:#fff; border-top:1px solid #e2e8f0; }
    .sb-ai-form input { flex:1; border:1px solid #cbd5e1; border-radius:10px; padding:8px 10px; font-size:13px; outline:none; background:#ffffff !important; color:#0f172a !important; caret-color:#0f172a; }
    .sb-ai-form input::placeholder { color:#64748b !important; opacity:1; }
    .sb-ai-form button { background:#0f172a; color:#fff; border:none; border-radius:10px; padding:8px 14px; font-weight:700; font-size:13px; cursor:pointer; }
    .sb-ai-wa { text-align:center; padding:6px; background:#ecfdf5; border-top:1px solid #a7f3d0; font-size:11px; }
    .sb-ai-wa a { color:#047857; font-weight:700; text-decoration:none; }
  `;
  document.head.appendChild(style);

  const btn = document.createElement("button");
  btn.id = "sb-ai-btn";
  btn.innerHTML = "💬 Ask AI Assistant";
  document.body.appendChild(btn);

  const box = document.createElement("div");
  box.id = "sb-ai-box";
  box.innerHTML = `
    <div class="sb-ai-head">
      <div><strong>Smart Billing AI Assistant</strong><small>14 Languages • हिन्दी • বাংলা • नेपाली • العربية +</small></div>
      <button class="sb-ai-close" type="button">&times;</button>
    </div>
    <div id="sb-ai-msgs">
      <div class="sb-m bot">Namaste! 🙏 Ask me anything about Smart Billing POS (Kirana, Hardware, Pharmacy, Hotel, Restaurant, Pricing, or Printer setup) in any of our 14 languages.</div>
    </div>
    <div class="sb-ai-quick">
      <button type="button" data-q="What is the price after 60-day free trial?">Pricing?</button>
      <button type="button" data-q="Will it work for my Hardware / Kirana shop?">My Shop?</button>
      <button type="button" data-q="How to connect Bluetooth thermal printer?">Printer?</button>
    </div>
    <form class="sb-ai-form" id="sb-ai-form">
      <input id="sb-ai-in" type="text" placeholder="Type your question..." autocomplete="off" />
      <button type="submit">Send</button>
    </form>
    <div class="sb-ai-wa"><a href="${WA_LINK}" target="_blank" rel="noopener">📱 Need live setup? Chat on WhatsApp (+91 89068 48560)</a></div>
  `;
  document.body.appendChild(box);

  const msgs = box.querySelector("#sb-ai-msgs");
  const input = box.querySelector("#sb-ai-in");

  function addMsg(text, who) {
    const d = document.createElement("div");
    d.className = "sb-m " + who;
    d.textContent = text;
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    return d;
  }

  async function sendQuestion(q) {
    const text = (q || "").trim();
    if (!text) return;
    addMsg(text, "user");
    const thinking = addMsg("Typing...", "bot");
    try {
      const res = await fetch("/.netlify/functions/ai-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const reply = data.reply || "Please message us on WhatsApp: +91 89068 48560.";
      thinking.textContent = reply;
      history.push({ role: "user", text }, { role: "model", text: reply });
    } catch (_) {
      thinking.textContent = "Offline right now. Message us on WhatsApp: +91 89068 48560.";
    }
    msgs.scrollTop = msgs.scrollHeight;
  }

  btn.addEventListener("click", () => { box.classList.toggle("open"); input.focus(); });
  box.querySelector(".sb-ai-close").addEventListener("click", () => box.classList.remove("open"));
  box.querySelectorAll(".sb-ai-quick button").forEach((b) => {
    b.addEventListener("click", () => sendQuestion(b.getAttribute("data-q")));
  });
  box.querySelector("#sb-ai-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = input.value;
    input.value = "";
    sendQuestion(val);
  });
})();
