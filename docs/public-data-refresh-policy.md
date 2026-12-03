# UADAV STREAM — Public data refresh policy (opt-in)

## Rule
Show a previously verified **public** response immediately when safe, asynchronously revalidate, and refresh the visible UI **only if it actually changed**. Do not introduce a second global service worker. The current service worker intentionally retires legacy offline fetch caching. Keep the existing `UADAVPublicCache.json()` behavior untouched while adopting the new `observePublic()` method section-by-section.

## Never use cached public data to grant access or certify freshness
- **Never SWR:** authentication, account recovery, email ownership, admin, permissions, worker security, Turnstile, payments, bookings/postulations, posting jobs/events, artist ownership, private studio, moderation, safety revocations. All mutations need server acknowledgement. Clear affected public cache/refresh after a successful write.
- **Time-sensitive:** event availability, job openings, radio currently-live indicators, streamer presence and counts. A cached card can be shown with a stale notice, but an availability/live status must be checked against the server before representing it as current.
- **Public metadata:** directory and profiles (respect removal/suspension), published carousel, genre/category labels, radio station directory, event/job listings (with freshness status), thumbnails and editorial content. Opt in incrementally, using bounded staleness.

## Proposed display priorities
1. Directories/artists: immediate snapshot (60m maximum) then background refresh; never display cached private or editorially disabled entries.
2. Public radio station directory: bounded metadata (5m), separately refresh actual live/now-playing state on network.
3. Cartelera/trabajo: public cached cards (1–2m), clearly label previous data while verifying expiry and withdrawn items; no cached assertion that an opening remains available.
4. Search: only previous explicit queries, keyed by full search/filter/province+API origin, short TTL and no private search logs.
5. Player: keep current persistence state and active transport untouched; cached metadata must never restart playback or reset the queue.
6. Shared app shell/branding: preserve current real-time site-state/visibility/kill switch checks; do not use stale state to reopen disabled sections.

## API usage
```js
const refresh = UADAVPublicCache.observePublic(
  apiBase + 'public/artistas',
  () => fetch(apiBase + 'public/artistas').then(r => {
    if (!r.ok) throw Error('HTTP ' + r.status);
    return r.json();
  }),
  (rows, {cached, refreshing}) => {
    // Validate/reconcile public visibility, then update the current view
    // without overwriting a typed search, scroll position or active player.
  },
  {maxStale: 60 * 60 * 1000, valid: Array.isArray}
);
await refresh.fresh; // Optional, do NOT await before first visible paint.
```

Do not opt unapproved sections into the new method yet. Test mobile/desktop, cold/warm/offline, cancellation, duplicate requests and return navigation. Maintain rollback branches and verify effective Pages restore before integration into main.

## Invidious
The initial artist directory uses `public/artistas` from KV/D1, not Invidious. YouTube discovery and official-channel libraries are a separate performance plane; investigate live Worker deployment, per-instance error/latency metrics, bounded adaptive fallback and canonical channel validation in staging. Do not change Worker in a frontend public-cache PR.

Documentation: https://web.dev/learn/pwa/serving ; https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Caching
