import { HEAD, FOOT, $ } from "./fb.js?v=5";
$("#w").innerHTML = HEAD + `
<h1>Penalty box online</h1>
<p class="o-sub">Penalty box TOs record penalties on their phones; the Head Referee sees every box live. Events are opened only with approval.</p>
<div class="grid">
 <div class="card"><h2 style="margin-top:0">Technical Delegate</h2><p>Ask for an online event, or create one with your link, as a trusted TD or with your federation code.</p>
  <div class="actions"><a class="btn" href="request.html">Request an event</a><a class="btn secondary" href="create.html">Create event</a></div></div>
 <div class="card"><h2 style="margin-top:0">Head Referee</h2><p>Follow every penalty box live. You need the event code and the Head Referee PIN from the TD.</p>
  <div class="actions"><a class="btn" href="hr.html">Open dashboard</a></div></div>
 <div class="card"><h2 style="margin-top:0">Penalty box TO</h2><p>Record penalties for your box (web version – the TriOfficial app will join the same way).</p>
  <div class="actions"><a class="btn" href="box.html">Open penalty box</a></div></div>
</div>` + FOOT;
