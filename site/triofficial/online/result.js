// Shows a newly created event: code, PINs and QR codes for joining (PINs are shown only once).
import { esc } from "./fb.js?v=5";
const BASE = "https://www.trisport.me/triofficial/online/";
export function renderResult(el, r, name) {
  const roles = Object.keys(r.pins);
  el.innerHTML = `
  <div class="card"><div class="small">Event created${name ? " – " + esc(name) : ""}</div>
   <div class="code">${esc(r.code)}</div>
   <p class="small">Closes ${new Date(r.closeAt).toLocaleDateString()} · data deleted ${new Date(r.deleteAt).toLocaleDateString()}</p>
   <p><strong>Save or print this page now – the PINs are shown only once.</strong></p>
   <div class="pinlist">
   ${roles.map((k) => `<div class="pinrow"><div><strong>${esc(k === "HR" ? "Head Referee" : k === "TD" ? "TD" : k + " box")}</strong><div class="small">${k === "HR" ? "Dashboard – live penalties" : k === "TD" ? "You – can close the event" : "Penalty box TO"}</div></div><div class="pin">${esc(r.pins[k])}</div></div>`).join("")}
   </div>
   <div class="actions no-print"><button class="printbtn">Print</button></div></div>
  <div class="grid">
   <div class="card"><strong>Penalty boxes</strong><p class="small">Scan, then enter the box PIN</p><div id="qrBox"></div><p class="small">${BASE}box.html?code=${esc(r.code)}</p></div>
   <div class="card"><strong>Head Referee</strong><p class="small">Scan, then enter the HR PIN</p><div id="qrHr"></div><p class="small">${BASE}hr.html?code=${esc(r.code)}</p></div>
  </div>`;
  el.querySelector(".printbtn").addEventListener("click", () => window.print());
  const qr = (id, text) => { try { new window.QRCode(document.getElementById(id), { text, width: 180, height: 180 }); } catch (e) { /* QR library missing – link is shown */ } };
  qr("qrBox", BASE + "box.html?code=" + r.code); qr("qrHr", BASE + "hr.html?code=" + r.code);
}
