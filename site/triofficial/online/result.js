// Shows a newly created event: code, PINs and QR codes for joining (PINs are shown only once).
import { esc } from "./fb.js";
const BASE = "https://www.trisport.me/triofficial/online/";
export function renderResult(el, r, name) {
  const roles = Object.keys(r.pins);
  el.innerHTML = `
  <div class="card"><div class="small">Event created${name ? " – " + esc(name) : ""}</div>
   <div class="code">${esc(r.code)}</div>
   <p class="small">Closes ${new Date(r.closeAt).toLocaleDateString()} · data deleted ${new Date(r.deleteAt).toLocaleDateString()}</p>
   <p><strong>Save or print this page now – the PINs are shown only once.</strong></p>
   <table class="pins"><tr><th>Role</th><th>Who</th><th>PIN</th></tr>
   ${roles.map((k) => `<tr><td>${esc(k)}</td><td class="small">${k === "HR" ? "Head Referee – dashboard" : k === "TD" ? "You (TD) – can close the event" : "Penalty box TO"}</td><td>${esc(r.pins[k])}</td></tr>`).join("")}
   </table>
   <div class="actions no-print"><button onclick="window.print()">Print</button></div></div>
  <div class="grid">
   <div class="card"><strong>Penalty boxes</strong><p class="small">Scan, then enter the box PIN</p><div id="qrBox"></div><p class="small">${BASE}box.html?code=${esc(r.code)}</p></div>
   <div class="card"><strong>Head Referee</strong><p class="small">Scan, then enter the HR PIN</p><div id="qrHr"></div><p class="small">${BASE}hr.html?code=${esc(r.code)}</p></div>
  </div>`;
  const qr = (id, text) => { try { new window.QRCode(document.getElementById(id), { text, width: 180, height: 180 }); } catch (e) { /* QR library missing – link is shown */ } };
  qr("qrBox", BASE + "box.html?code=" + r.code); qr("qrHr", BASE + "hr.html?code=" + r.code);
}
