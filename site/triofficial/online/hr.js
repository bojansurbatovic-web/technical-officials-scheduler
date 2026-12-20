import { HEAD, FOOT, $, esc, say, errText, db, auth, call, collection, doc, onSnapshot, setDoc, Timestamp, fmtTime, mmss } from "./fb.js?v=5";
import { joinFlow, leave } from "./join.js?v=5";
$("#w").innerHTML = HEAD + `<h1>Head Referee</h1><div id="main"></div>` + FOOT;
const main = $("#main");
const s = await joinFlow(main, "trioHr", (r) => r.role === "hr" || r.role === "td", "Join as Head Referee (HR PIN) or TD");
main.innerHTML = `<p class="o-sub"><span class="live"></span><strong>${esc(s.name)}</strong> · ${esc(s.date)} · ${esc(s.venue)} · event ${esc(s.code)} · ${s.role.toUpperCase()}
  <button class="secondary" id="lv" style="padding:4px 10px;font-size:13px;margin-left:8px">Leave</button>
  ${s.role === "td" ? `<button class="danger" id="cl" style="padding:4px 10px;font-size:13px;margin-left:4px">Close event</button>` : ""}</p>
  <div class="row" id="stats"></div><div class="grid" id="boxes" style="margin-top:14px"></div><div class="msg" id="m"></div>`;
$("#lv").onclick = () => leave("trioHr");
if ($("#cl")) $("#cl").onclick = async () => { try { await call("closeEvent", { eventId: s.eventId }); say($("#m"), "Event closed – boxes can no longer write.", "good"); } catch (e) { say($("#m"), errText(e), "err"); } };
let boxes = [], pens = [], notes = {};
onSnapshot(doc(db, "events", s.eventId), (d) => { boxes = d.get("boxes") || []; if (d.get("status") !== "open") say($("#m"), "Event is closed.", ""); draw(); }, (e) => say($("#m"), errText(e), "err"));
onSnapshot(collection(db, "events", s.eventId, "penalties"), (q) => { pens = q.docs.map((d) => ({ id: d.id, ...d.data() })); draw(); }, (e) => say($("#m"), errText(e), "err"));
onSnapshot(collection(db, "events", s.eventId, "hrNotes"), (q) => { notes = {}; q.docs.forEach((d) => { notes[d.get("penaltyId")] = d.data(); }); draw(); });
const left = (p) => p.startedAt ? p.seconds - (Date.now() - p.startedAt.toMillis()) / 1000 : p.seconds;
const ORDER = { serving: 0, waiting: 1, served: 2, not_served: 3, cancelled: 4 };
function draw() {
  const c = (st) => pens.filter((p) => p.status === st).length;
  $("#stats").innerHTML = [["Waiting", c("waiting")], ["Serving", c("serving")], ["Served", c("served")], ["Not served", c("not_served")]]
    .map(([k, v]) => `<div class="card" style="margin:0"><div class="small">${k}</div><div class="big">${v}</div></div>`).join("");
  $("#boxes").innerHTML = boxes.map((b) => {
    const list = pens.filter((p) => p.box === b).sort((x, y) => (ORDER[x.status] - ORDER[y.status]) || ((y.enteredAt?.toMillis() || 0) - (x.enteredAt?.toMillis() || 0)));
    return `<div class="card boxcol"><h3>${esc(b)} <span class="small">${list.length}</span></h3>${list.map((p) => {
      const ack = notes[p.id]?.ack;
      const t = p.status === "serving" ? mmss(left(p)) : mmss(p.seconds);
      const when = p.servedAt ? "at " + fmtTime(p.servedAt) : p.startedAt ? "since " + fmtTime(p.startedAt) : "entered " + fmtTime(p.enteredAt);
      return `<div class="pen ${ack ? "acked" : ""}"><div><strong>#${esc(p.athlete)}</strong> <span class="small">${esc((p.codes || []).join("+"))} ×${p.violations}${p.toName ? " · " + esc(p.toName) : ""}</span><br>
        <span class="pill ${p.status}">${p.status.replace("_", " ")}</span> <span class="small">${when}</span></div>
        <div style="text-align:right"><div class="t">${t}</div>${s.role === "hr" && !ack && ["served", "not_served"].includes(p.status) ? `<button class="secondary" data-ack="${esc(p.id)}" style="padding:3px 9px;font-size:12px">OK</button>` : ack ? `<span class="small">✓ seen</span>` : ""}</div></div>`;
    }).join("") || `<p class="small">No penalties</p>`}</div>`;
  }).join("");
}
$("#boxes").addEventListener("click", async (e) => {
  const id = e.target.dataset?.ack; if (!id) return;
  try { await setDoc(doc(db, "events", s.eventId, "hrNotes", id), { penaltyId: id, ack: true, by: auth.currentUser.uid, at: Timestamp.now() }); } catch (er) { say($("#m"), errText(er), "err"); }
});
setInterval(() => { if (pens.some((p) => p.status === "serving")) draw(); }, 1000);
