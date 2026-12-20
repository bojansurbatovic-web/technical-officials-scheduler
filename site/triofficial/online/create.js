import { HEAD, FOOT, $, say, errText, ensureAnon, call, auth, waitAuth, sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink, esc } from "./fb.js?v=5";
import { renderResult } from "./result.js?v=5";
const P = new URLSearchParams(location.search);
const BOXES = ["Bike", "Run", "T1", "T2", "Other"];
const boxField = (sel = ["Bike", "Run"]) => `<label>Penalty boxes</label><div class="boxes">${BOXES.map((b) => `<label><input type="checkbox" name="boxes" value="${b}" ${sel.includes(b) ? "checked" : ""}> ${b}</label>`).join("")}</div>`;
const eventFields = `<div class="row"><div><label>Event name</label><input name="eventName" required maxlength="120"></div><div><label>Race date</label><input name="date" type="date" required></div></div><label>Venue</label><input name="venue" required maxlength="120">` + boxField();
const data = (form) => { const f = new FormData(form); const d = Object.fromEntries([...f.entries()].filter(([k]) => k !== "boxes")); d.boxes = f.getAll("boxes"); return d; };
const W = $("#w");
W.innerHTML = HEAD + `<h1>Create an online event</h1><div id="main"></div><div id="out"></div>` + FOOT;
const main = $("#main"), out = $("#out");

async function run(btn, msg, fn) {
  btn.disabled = true;
  try { const r = await fn(); main.innerHTML = ""; renderResult(out, r.res, r.name); }
  catch (e) { say(msg, errText(e), "err"); btn.disabled = false; }
}

if (P.get("t")) {                                   // 1) approved request – one-time link
  main.innerHTML = `<div class="card"><p>Your request is approved. Create the event now – this link works once.</p>
   <form id="f">${boxField(BOXES.slice(0, 2))}<div class="actions"><button id="go">Create my event</button></div><div class="msg" id="m"></div></form></div>`;
  $("#f").addEventListener("submit", (e) => { e.preventDefault(); const d = data(e.target);
    run($("#go"), $("#m"), async () => { await ensureAnon(); return { res: await call("createFromInvite", { token: P.get("t"), boxes: d.boxes }) }; }); });
} else if (isSignInWithEmailLink(auth, location.href)) {   // 2) trusted TD coming back from the e-mail link
  let email = localStorage.getItem("trioEmail") || "";
  main.innerHTML = `<div class="card"><form id="s"><label>Confirm your e-mail</label><input name="email" type="email" required value="${esc(email)}"><div class="actions"><button id="sb">Continue</button></div><div class="msg" id="ms"></div></form></div>`;
  $("#s").addEventListener("submit", async (e) => { e.preventDefault(); email = new FormData(e.target).get("email");
    try { await signInWithEmailLink(auth, email, location.href); history.replaceState(null, "", "create.html?mode=trusted"); trustedForm(); }
    catch (er) { say($("#ms"), errText(er), "err"); } });
  if (email) $("#sb").click();
} else {
  const u = await waitAuth();
  if (u && u.email && P.get("mode") === "trusted") trustedForm(); else chooser();
}

function chooser() {
  main.innerHTML = `<p class="o-sub">Got an approval e-mail? Open the link in it. Otherwise:</p>
  <div class="grid">
   <div class="card"><h2 style="margin-top:0">Trusted TD</h2><p class="small">We send a sign-in link to your e-mail (no password).</p>
    <form id="t"><label>E-mail</label><input name="email" type="email" required><div class="actions"><button id="tb">Send sign-in link</button></div><div class="msg" id="mt"></div></form></div>
   <div class="card"><h2 style="margin-top:0">Federation code</h2><p class="small">Your national federation gives you the code.</p>
    <form id="fc"><label>Federation code</label><input name="federationCode" required maxlength="30" style="text-transform:uppercase">${eventFields}<div class="actions"><button id="fb">Create event</button></div><div class="msg" id="mf"></div></form></div>
  </div>
  <p class="small">No link, not trusted, no code? <a href="request.html">Request an event</a>.</p>`;
  $("#t").addEventListener("submit", async (e) => { e.preventDefault(); const email = new FormData(e.target).get("email"); const b = $("#tb"); b.disabled = true;
    try { await sendSignInLinkToEmail(auth, email, { url: location.origin + location.pathname + "?mode=trusted", handleCodeInApp: true });
      localStorage.setItem("trioEmail", email); say($("#mt"), "Link sent – open it on this device.", "good"); }
    catch (er) { say($("#mt"), errText(er), "err"); b.disabled = false; } });
  $("#fc").addEventListener("submit", (e) => { e.preventDefault(); const d = data(e.target);
    run($("#fb"), $("#mf"), async () => { await ensureAnon(); return { res: await call("createWithFederationCode", d), name: d.eventName }; }); });
}

function trustedForm() {
  main.innerHTML = `<div class="card"><p>Signed in as <strong>${esc(auth.currentUser.email)}</strong> (trusted TD, max 3 open events).</p>
   <form id="tf">${eventFields}<div class="actions"><button id="tg">Create event</button></div><div class="msg" id="mg"></div></form></div>`;
  $("#tf").addEventListener("submit", (e) => { e.preventDefault(); const d = data(e.target);
    run($("#tg"), $("#mg"), async () => ({ res: await call("createAsTrusted", d), name: d.eventName })); });
}
