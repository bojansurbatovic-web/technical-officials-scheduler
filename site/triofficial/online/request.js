import { HEAD, FOOT, $, say, errText, ensureAnon, call } from "./fb.js?v=4";
$("#w").innerHTML = HEAD + `
<h1>Request an online event</h1>
<p class="o-sub">After approval you get a one-time link by e-mail (valid 14 days) to create the event.</p>
<form class="card" id="f">
 <div class="row"><div><label>Your name</label><input name="tdName" required maxlength="80"></div>
 <div><label>E-mail</label><input name="email" type="email" required maxlength="120"></div></div>
 <label>Role / federation (optional)</label><input name="role" maxlength="120" placeholder="e.g. Technical Delegate, Triathlon Montenegro">
 <div class="row"><div><label>Event name</label><input name="eventName" required maxlength="120"></div>
 <div><label>Race date</label><input name="date" type="date" required></div></div>
 <label>Venue</label><input name="venue" required maxlength="120">
 <label>Penalty boxes</label><div class="boxes">${["Bike","Run","T1","T2","Other"].map(b=>`<label><input type="checkbox" name="boxes" value="${b}" ${b==="Bike"||b==="Run"?"checked":""}> ${b}</label>`).join("")}</div>
 <div class="actions"><button id="send">Send request</button></div><div class="msg" id="m"></div>
</form>` + FOOT;
$("#f").addEventListener("submit", async (ev) => {
  ev.preventDefault(); const f = new FormData(ev.target); const b = $("#send"); b.disabled = true;
  try {
    await ensureAnon();
    const d = Object.fromEntries([...f.entries()].filter(([k]) => k !== "boxes")); d.boxes = f.getAll("boxes");
    await call("submitRequest", d);
    say($("#m"), "Request sent. You will get an e-mail when it is approved.", "good"); ev.target.reset();
  } catch (e) { say($("#m"), errText(e), "err"); } finally { b.disabled = false; }
});
