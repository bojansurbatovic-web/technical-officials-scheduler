import { renderResult } from "./result.js?v=4";
import { HEAD, FOOT, $, esc, say, errText, db, auth, call, collection, onSnapshot, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from "./fb.js?v=4";
$("#w").innerHTML = HEAD + `<h1>Admin</h1><div id="main"></div><div class="msg" id="m"></div>` + FOOT;
const main = $("#main"), M = $("#m");
let unsubs = [];
onAuthStateChanged(auth, (u) => {
  unsubs.forEach((f) => f()); unsubs = [];
  if (!u || u.isAnonymous || u.providerData[0]?.providerId !== "google.com") {
    main.innerHTML = `<div class="card"><p>Sign in with the admin Google account.</p><button id="g">Sign in with Google</button></div>`;
    $("#g").onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch((e) => say(M, errText(e), "err"));
    return;
  }
  render(u);
});
const day = (iso) => iso ? iso.slice(0, 10) : "";
const ts = (t) => t?.toDate ? t.toDate().toLocaleString() : "";
function render(u) {
  main.innerHTML = `<p class="o-sub">Signed in as ${esc(u.email)} <button class="secondary" id="so" style="padding:4px 10px;font-size:13px">Sign out</button></p>
  <h2>Requests</h2><div class="card"><table><thead><tr><th>Received</th><th>TD</th><th>Event</th><th>Date</th><th>Boxes</th><th>Status</th><th></th></tr></thead><tbody id="rq"></tbody></table></div>
  <h2>Trusted TDs <span class="small">(max 3 open events each)</span></h2>
  <div class="card"><table><thead><tr><th>E-mail</th><th>Name</th><th>Until</th><th>Active</th><th></th></tr></thead><tbody id="tt"></tbody></table>
   <form id="tf" class="row" style="margin-top:12px;align-items:end"><div><label>E-mail</label><input name="email" type="email" required></div><div><label>Name</label><input name="name"></div><div><label>Until</label><input name="until" type="date" required value="2027-12-31"></div><div><button>Add / update</button></div></form></div>
  <h2>Federation codes</h2>
  <div class="card"><table><thead><tr><th>Code</th><th>Federation</th><th>Used</th><th>Valid</th><th>Active</th><th></th></tr></thead><tbody id="ff"></tbody></table>
   <form id="fcf" class="row" style="margin-top:12px;align-items:end"><div><label>Prefix (letters)</label><input name="prefix" required maxlength="8" pattern="[A-Za-z]{2,8}" placeholder="MNE" style="text-transform:uppercase"></div><div><label>Federation</label><input name="name" required></div><div><label>Events</label><input name="quota" type="number" value="10" min="1" max="500"></div><div><button>Add / update</button></div></form></div>
  <h2>Events</h2><div class="card"><table><thead><tr><th>Code</th><th>Event</th><th>Date</th><th>Via</th><th>TD</th><th>Status</th><th></th></tr></thead><tbody id="ev"></tbody></table></div><div id="pinsOut"></div>`;
  $("#so").onclick = () => signOut(auth);
  const err = (e) => say(M, errText(e) + " – is this the admin account?", "err");
  unsubs.push(onSnapshot(collection(db, "requests"), (q) => {
    const r = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.status === "pending" ? -1 : 1) - (b.status === "pending" ? -1 : 1) || (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
    $("#rq").innerHTML = r.map((x) => `<tr><td class="small">${ts(x.createdAt)}</td><td>${esc(x.tdName)}<br><span class="small">${esc(x.email)}${x.role ? " · " + esc(x.role) : ""}</span></td><td>${esc(x.eventName)}<br><span class="small">${esc(x.venue)}</span></td><td>${esc(x.date)}</td><td class="small">${esc((x.boxes || []).join(", "))}</td><td><span class="pill">${esc(x.status)}</span></td>
      <td>${x.status === "pending" ? `<button class="ok" data-ap="${esc(x.id)}">Approve</button> <button class="danger" data-de="${esc(x.id)}">Decline</button>`
        : x.status === "created" ? `<span class="small">✓ event ${esc(x.eventCode || "")} created</span>` : x.status === "approved" ? `<span class="small">${x.mail === "sent" ? "✓ e-mailed" : x.mail === "failed" ? "⚠ e-mail failed" : "e-mail unknown"}</span><br>${x.link ? `<button class="secondary" data-copy="${esc(x.link)}" style="padding:4px 9px;font-size:12px">Copy link</button> ` : ""}<button class="secondary" data-rs="${esc(x.id)}" style="padding:4px 9px;font-size:12px">Send link again</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="7" class="small">No requests</td></tr>`;
  }, err));
  unsubs.push(onSnapshot(collection(db, "trustedTds"), (q) => {
    $("#tt").innerHTML = q.docs.map((d) => d.data()).map((t) => `<tr><td>${esc(t.email)}</td><td>${esc(t.name)}</td><td>${esc(t.until)}</td><td>${t.active ? "yes" : "no"}</td><td><button class="secondary" data-tt="${esc(t.email)}" data-on="${t.active ? 0 : 1}" data-until="${esc(t.until)}" data-name="${esc(t.name)}">${t.active ? "Disable" : "Enable"}</button></td></tr>`).join("") || `<tr><td colspan="5" class="small">None yet</td></tr>`;
  }, err));
  unsubs.push(onSnapshot(collection(db, "federations"), (q) => {
    $("#ff").innerHTML = q.docs.map((d) => d.data()).map((f) => `<tr><td><strong>${esc(f.code)}</strong></td><td>${esc(f.name)}</td><td>${f.used || 0} / ${f.quota}</td><td class="small">${esc(f.validFrom)} – ${esc(f.validUntil)}</td><td>${f.active ? "yes" : "no"}</td><td><button class="secondary" data-fc="${esc(f.code)}" data-on="${f.active ? 0 : 1}" data-name="${esc(f.name)}" data-quota="${f.quota}">${f.active ? "Disable" : "Enable"}</button></td></tr>`).join("") || `<tr><td colspan="6" class="small">None yet</td></tr>`;
  }, err));
  let owners = {};
  const loadOwners = () => call("adminEventOwners", {}).then((o) => { owners = o || {}; document.querySelectorAll("[data-owner]").forEach((el) => { el.textContent = owners[el.dataset.owner] || ""; }); }).catch(() => {});
  unsubs.push(onSnapshot(collection(db, "events"), (q) => {
    setTimeout(loadOwners, 0);
    const ev = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    $("#ev").innerHTML = ev.map((e) => `<tr><td><strong>${esc(e.code)}</strong></td><td>${esc(e.name)}<br><span class="small">${esc(e.venue)}</span></td><td>${esc(e.date)}</td><td class="small">${esc(e.createdVia)}${e.federationId ? " · " + esc(e.federationId) : ""}</td><td class="small" data-owner="${esc(e.id)}">${esc(owners[e.id] || "")}</td><td><span class="pill">${esc(e.status)}</span></td><td>${e.status === "open" ? `<button class="secondary" data-pins="${esc(e.id)}" style="padding:4px 9px;font-size:12px">New PINs</button> <button class="secondary" data-close="${esc(e.id)}" style="padding:4px 9px;font-size:12px">Close</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="7" class="small">No events</td></tr>`;
  }, err));
  main.onclick = async (e) => {
    const b = e.target.closest("button"); if (!b || !b.dataset) return; const d = b.dataset;
    try {
      if (d.ap) { b.disabled = true; const r = await call("adminDecide", { requestId: d.ap, approve: true });
        say(M, `Approved. ${r.mailed ? "Link e-mailed to the TD." : "E-mail NOT sent – send this link yourself:"} ${r.link} (valid until ${day(r.expiresAt)})`, r.mailed ? "good" : ""); }
      if (d.pins && confirm("Make new PINs for this event? The old PINs stop working (phones already joined stay joined).")) {
        b.disabled = true; const r = await call("adminResetPins", { eventId: d.pins });
        renderResult($("#pinsOut"), r, r.name); $("#pinsOut").scrollIntoView({ behavior: "smooth" }); say(M, "New PINs below – send them to the TD.", "good"); b.disabled = false; }
      if (d.copy) { await navigator.clipboard.writeText(d.copy).catch(() => {}); say(M, "Link copied: " + d.copy, "good"); }
      if (d.rs) { b.disabled = true; say(M, "Sending…", "");
        const r = await call("adminResendLink", { requestId: d.rs });
        say(M, `${r.mailed ? "New link e-mailed to the TD." : "E-mail failed again – send this link yourself:"} ${r.link} (valid until ${day(r.expiresAt)})`, r.mailed ? "good" : "err"); b.disabled = false; }
      if (d.de) { const reason = prompt("Reason (optional, sent to the TD)") || ""; b.disabled = true; await call("adminDecide", { requestId: d.de, approve: false, reason }); say(M, "Declined.", "good"); }
      if (d.tt) await call("adminSetTrustedTd", { email: d.tt, name: d.name, until: d.until, active: d.on === "1" });
      if (d.fc) await call("adminSetFederation", { code: d.fc, name: d.name, quota: parseInt(d.quota), active: d.on === "1" });
      if (d.close && confirm("Close this event? Boxes will no longer be able to write.")) await call("closeEvent", { eventId: d.close });
    } catch (er) { say(M, errText(er), "err"); b.disabled = false; }
  };
  $("#tf").addEventListener("submit", async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    try { await call("adminSetTrustedTd", { ...f, active: true }); e.target.reset(); say(M, "Trusted TD saved.", "good"); } catch (er) { say(M, errText(er), "err"); } });
  $("#fcf").addEventListener("submit", async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    try { const r = await call("adminSetFederation", { prefix: f.prefix, name: f.name, quota: parseInt(f.quota) || 10 }); e.target.reset(); say(M, "New federation code: " + r.code + " – send it to the federation.", "good"); } catch (er) { say(M, errText(er), "err"); } });
}
