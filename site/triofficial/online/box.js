import { HEAD, FOOT, $, esc, say, errText, db, auth, collection, doc, query, where, onSnapshot, setDoc, updateDoc, Timestamp, fmtTime, mmss } from "./fb.js?v=4";
import { joinFlow, leave } from "./join.js?v=4";
const CODES = { D: "Dismount line", M: "Mount line", S: "Swim conduct", B: "Bike behaviour", E: "Equipment outside bin", L: "Littering", V: "Other violation", R: "Run behaviour" };
const PRESETS = [10, 15, 20, 30, 60, 90, 120, 180, 300, 420];
$("#w").innerHTML = HEAD + `<h1>Penalty box</h1><div id="main"></div>` + FOOT;
const main = $("#main");
const s = await joinFlow(main, "trioBox", (r) => r.role === "box", "Join as penalty box TO");
const col = collection(db, "events", s.eventId, "penalties");
main.innerHTML = `
 <p class="o-sub"><strong>${esc(s.name)}</strong> · ${esc(s.date)} · ${esc(s.venue)} · box <span class="pill">${esc(s.box)}</span> · event ${esc(s.code)}
   <button class="secondary no-print" id="lv" style="padding:4px 10px;font-size:13px;margin-left:8px">Leave</button></p>
 <form class="card" id="nf">
  <div class="row"><div><label>TO name</label><input name="toName" maxlength="80" value="${esc(localStorage.getItem("trioTo") || "")}"></div>
  <div><label>Athlete number</label><input name="athlete" required maxlength="10" inputmode="numeric"></div></div>
  <div class="row"><div><label>Penalty type</label><select name="code">${Object.entries(CODES).map(([k, v]) => `<option value="${k}">${k} – ${v}</option>`).join("")}</select></div>
  <div><label>Violations</label><input name="violations" type="number" min="1" max="20" value="1"></div>
  <div><label>Time per violation</label><select name="unit">${PRESETS.map((p) => `<option value="${p}" ${p === 10 ? "selected" : ""}>${mmss(p)}</option>`).join("")}</select></div></div>
  <div class="actions"><button id="sv">Save</button></div><div class="msg" id="m"></div>
 </form>
 <h2>Athletes in this box</h2><div class="card"><table><thead><tr><th>Athlete</th><th>Type</th><th>Time</th><th>Status</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>`;
$("#lv").onclick = () => leave("trioBox");
$("#nf").addEventListener("submit", async (e) => {
  e.preventDefault(); const f = new FormData(e.target); localStorage.setItem("trioTo", f.get("toName") || "");
  const v = Math.max(1, Math.min(20, parseInt(f.get("violations")) || 1));
  const d = { box: s.box, athlete: String(f.get("athlete")).trim(), codes: [f.get("code")], violations: v, seconds: v * parseInt(f.get("unit")),
    status: "waiting", enteredAt: Timestamp.now(), deviceUid: auth.currentUser.uid };
  if (f.get("toName")) d.toName = String(f.get("toName")).slice(0, 80);
  try { await setDoc(doc(col), d); e.target.athlete.value = ""; say($("#m"), `Saved: ${d.athlete} – ${mmss(d.seconds)}`, "good"); }
  catch (er) { say($("#m"), errText(er), "err"); }
});
let rows = [];
onSnapshot(query(col, where("box", "==", s.box)), (snap) => {
  rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.enteredAt?.toMillis() || 0) - (b.enteredAt?.toMillis() || 0)); draw();
}, (er) => say($("#m"), errText(er), "err"));
function left(p) { return p.startedAt ? p.seconds - (Date.now() - p.startedAt.toMillis()) / 1000 : p.seconds; }
async function set(id, data) { try { await updateDoc(doc(col, id), data); } catch (er) { say($("#m"), errText(er), "err"); } }
function draw() {
  $("#tb").innerHTML = rows.map((p) => {
    const t = p.status === "serving" ? mmss(left(p)) : mmss(p.seconds);
    const btn = p.status === "waiting" ? `<button data-a="start" data-id="${esc(p.id)}">Start</button> <button class="secondary" data-a="ns" data-id="${esc(p.id)}">Not served</button>`
      : p.status === "serving" ? `<button class="ok" data-a="done" data-id="${esc(p.id)}">Served</button>` : (p.servedAt ? fmtTime(p.servedAt) : "");
    return `<tr><td><strong>${esc(p.athlete)}</strong></td><td>${esc((p.codes || []).join("+"))} ×${p.violations}</td><td>${t}</td><td><span class="pill ${p.status}">${p.status.replace("_", " ")}</span></td><td>${btn}</td></tr>`;
  }).join("") || `<tr><td colspan="5" class="small">No athletes yet</td></tr>`;
}
$("#tb").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return; const id = b.dataset.id;
  if (b.dataset.a === "start") set(id, { status: "serving", startedAt: Timestamp.now() });
  if (b.dataset.a === "done") set(id, { status: "served", servedAt: Timestamp.now() });
  if (b.dataset.a === "ns") set(id, { status: "not_served" });
});
setInterval(() => {
  for (const p of rows) if (p.status === "serving" && left(p) <= 0 && !p._auto) { p._auto = 1; set(p.id, { status: "served", servedAt: Timestamp.now() }); if (navigator.vibrate) navigator.vibrate(400); }
  if (rows.some((p) => p.status === "serving")) draw();
}, 1000);
