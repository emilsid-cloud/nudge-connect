# Nudge: Claude's approval page

The page Supabase Auth's OAuth 2.1 server sends the user to when Claude asks
for access to Nudge (version 1.7.0, `docs/plans/version-1.7.0.md`). It is
served by GitHub Pages from a separate public repository that holds only these
files; the copy here is the source.

- `consent.html`, `consent.js`, `consent.css`: the page.
- `supabase-2.119.0.js`: supabase-js 2.119.0 (MIT), the UMD build from npm,
  kept here so the page loads nothing from elsewhere.

Only Claude's own return addresses (claude.ai, claude.com) can be approved.
The key in `consent.js` is the public (publishable) one, as in the app.
