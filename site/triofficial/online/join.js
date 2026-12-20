// Joining an event with its code + role PIN; the session is kept on this device.
import { $, esc, say, errText, ensureAnon, call, auth, waitAuth } from "./fb.js?v=5";
export async function joinFlow(root, key, accept, title) {
  await waitAuth();
  const saved = JSON.parse(localStorage.getItem(key) || "null");
  if (saved && auth.currentUser) return saved;
  const code = new URLSearchParams(location.search).get("code") || "";
  return new Promise((resolve) => {
    root.innerHTML = `<form class="card" id="jf"><h2 style="margin-top:0">${esc(title)}</h2>
      <div class="row"><div><label>Event code</label><input name="code" required maxlength="10" value="${esc(code)}" style="text-transform:uppercase"></div>
      <div><label>PIN</label><input name="pin" required maxlength="6" inputmode="numeric" autocomplete="off"></div></div>
      <div class="actions"><button id="jb">Join</button></div><div class="msg" id="jm"></div></form>`;
    $("#jf").addEventListener("submit", async (e) => {
      e.preventDefault(); const f = new FormData(e.target); const b = $("#jb"); b.disabled = true;
      try {
        await ensureAnon();
        const r = await call("joinEvent", { code: String(f.get("code")).trim().toUpperCase(), pin: String(f.get("pin")).trim() });
        if (!accept(r)) throw new Error("This PIN is for another role (" + (r.box || r.role) + ")");
        const s = { ...r, code: String(f.get("code")).trim().toUpperCase() };
        localStorage.setItem(key, JSON.stringify(s)); resolve(s);
      } catch (er) { say($("#jm"), errText(er), "err"); b.disabled = false; }
    });
  });
}
export function leave(key) { localStorage.removeItem(key); location.href = location.pathname; }
