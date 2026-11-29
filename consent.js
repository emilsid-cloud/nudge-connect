// Nudge: approving Claude's access (see consent.html).
"use strict";

const SUPABASE_URL = "https://cvghgajrstqioqbxyzlc.supabase.co";
// Public, as in the app (app/config/supabase.json).
const PUBLISHABLE_KEY = "sb_publishable_U_iNZqsXxIsyR351RqQgfA_R5qXb62C";

// Only Claude's own return addresses can be approved here.
const CLAUDE_HOSTS = ["claude.ai", "claude.com"];

const db = window.supabase.createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: {
    flowType: "pkce",
    // The sign-in lives only in this tab, and is ended after the decision.
    storage: window.sessionStorage,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

const $ = (id) => document.getElementById(id);

function show(id) {
  for (const el of document.querySelectorAll(".card")) el.hidden = el.id !== id;
}

function fail(text) {
  $("error-text").textContent = text;
  show("error");
}

const params = new URLSearchParams(location.search);
const authorizationId = params.get("authorization_id");

/** Only a Claude address over https, exactly. */
function fromClaude(redirect) {
  try {
    const u = new URL(redirect);
    return u.protocol === "https:" && CLAUDE_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
}

async function leave(url) {
  // The sign-in on this page is not needed any more.
  try {
    await db.auth.signOut({ scope: "local" });
  } catch {
    // Nothing to keep anyway.
  }
  location.replace(url);
}

async function decide(approve) {
  for (const b of document.querySelectorAll("button")) b.disabled = true;
  // This page goes back itself, after ending its sign-in.
  const options = { skipBrowserRedirect: true };
  const { data, error } = approve
    ? await db.auth.oauth.approveAuthorization(authorizationId, options)
    : await db.auth.oauth.denyAuthorization(authorizationId, options);
  if (error || !data?.redirect_url) {
    fail(error?.message ?? "לא התקבלה תשובה.");
    return;
  }
  // Back only to Claude: a refused stranger gets no visit from this page.
  if (!fromClaude(data.redirect_url)) {
    $("done-text").textContent = approve ? "אושר." : "סירבת. אפשר לסגור את הדף.";
    show("done");
    try {
      await db.auth.signOut({ scope: "local" });
    } catch {
      // Nothing to keep anyway.
    }
    return;
  }
  $("done-text").textContent = approve ? "אושר. חוזרים ל-Claude…" : "סירבת. חוזרים…";
  show("done");
  await leave(data.redirect_url);
}

/**
 * Inside another page's frame (B119, 1.11.1): GitHub Pages cannot send
 * frame-ancestors, and a page around this one could trick a click on its
 * buttons. So in a frame there are no buttons at all, and nothing is asked.
 */
function framed() {
  try {
    return window.self !== window.top;
  } catch {
    // The page around it does not let it look: a frame too.
    return true;
  }
}

async function start() {
  if (framed()) {
    for (const b of document.querySelectorAll("button")) b.remove();
    fail("מטעמי אבטחה הדף לא עובד בתוך דף אחר. פתח את הקישור בחלון משלו.");
    return;
  }
  if (!authorizationId || !/^[A-Za-z0-9-]{1,100}$/.test(authorizationId)) {
    fail("הדף נפתח בלי בקשה מ-Claude.");
    return;
  }

  const { data: sessionData } = await db.auth.getSession();
  if (!sessionData.session) {
    show("signin");
    $("google").onclick = async () => {
      $("google").disabled = true;
      const back = new URL(location.pathname, location.origin);
      back.searchParams.set("authorization_id", authorizationId);
      const { error } = await db.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: back.toString() },
      });
      if (error) fail(error.message);
    };
    return;
  }

  const { data, error } = await db.auth.oauth.getAuthorizationDetails(authorizationId);
  if (error || !data) {
    fail(error?.message ?? "הבקשה לא נמצאה, או שפג תוקפה.");
    return;
  }
  // Approved before: Supabase sends straight back.
  if (!("authorization_id" in data) && data.redirect_url) {
    if (!fromClaude(data.redirect_url)) {
      fail("הכתובת שאליה הבקשה חוזרת אינה של Claude.");
      return;
    }
    await leave(data.redirect_url);
    return;
  }

  const redirect = data.redirect_uri ?? "";
  if (!fromClaude(redirect)) {
    $("foreign-redirect").textContent = redirect || "(אין כתובת)";
    $("deny-foreign").onclick = () => decide(false);
    show("foreign");
    return;
  }

  const name = data.client?.name || "Claude";
  $("client").textContent = name;
  for (const el of document.querySelectorAll(".client-again")) el.textContent = name;
  $("who").textContent = sessionData.session.user.email ?? "";
  $("redirect").textContent = new URL(redirect).hostname;
  $("approve").onclick = () => decide(true);
  $("deny").onclick = () => decide(false);
  show("ask");
}

start().catch((e) => fail(String(e?.message ?? e)));
