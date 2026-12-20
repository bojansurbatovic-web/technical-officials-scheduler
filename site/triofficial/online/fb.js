// TriOfficial Online – shared Firebase setup for the web pages.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut,
         sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, doc, query, where, orderBy, onSnapshot, getDocs, setDoc, updateDoc, Timestamp, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-functions.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app-check.js";

export const app = initializeApp({
  apiKey: "AIzaSyDqbubK9gZX0u2xQPwd4iy5jOI_fG8E7cY",
  authDomain: "triofficial-online.firebaseapp.com",
  projectId: "triofficial-online",
  storageBucket: "triofficial-online.firebasestorage.app",
  messagingSenderId: "418510249799",
  appId: "1:418510249799:web:bb02e4800a5d7d783c7662",
});
// App Check: proves the calls come from these pages (reCAPTCHA Enterprise, invisible, no puzzle)
try {
  initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider("6Lch20suAAAAAE8kGUDAc0CXmNRnD2AohwuYM74M"), isTokenAutoRefreshEnabled: true });
} catch (e) { console.warn("App Check not started", e); }
export const auth = getAuth(app);
export const db = getFirestore(app);
const fns = getFunctions(app, "europe-west1");
export const call = (name, data) => httpsCallable(fns, name)(data).then((r) => r.data);
export { signInAnonymously, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut, sendSignInLinkToEmail,
  isSignInWithEmailLink, signInWithEmailLink, collection, doc, query, where, orderBy, onSnapshot, getDocs, setDoc, updateDoc, Timestamp, serverTimestamp };

export const $ = (s, r = document) => r.querySelector(s);
export function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
export function say(el, text, kind = "") { el.className = "msg show " + kind; el.textContent = text; }
export function errText(e) { return (e && (e.message || e.code)) ? String(e.message || e.code).replace(/^.*?:\s*/, "") : "Something went wrong"; }
export async function ensureAnon() {
  if (auth.currentUser) return auth.currentUser;
  return (await signInAnonymously(auth)).user;
}
export function waitAuth() { return new Promise((res) => { const u = onAuthStateChanged(auth, (x) => { u(); res(x); }); }); }
export function fmtTime(ts) { if (!ts) return ""; const d = ts.toDate ? ts.toDate() : new Date(ts); return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }); }
export function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
export const HEAD = `<div class="o-top"><img src="../../assets/img/triofficial-icon.png" alt=""><div><strong>TriOfficial Online</strong><br><a href="./">Penalty box online</a></div></div>`;
export const FOOT = `<p class="disclaimer">TriOfficial is an informational app. For the exact and current rules always consult World Triathlon (triathlon.org) and your event's Technical Delegate.<br><a href="privacy.html">Privacy – what TriOfficial Online stores</a></p>`;
