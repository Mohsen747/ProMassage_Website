# Known Issues

Pre-existing bugs tracked for later, dedicated fixes. Do not silently work around
these — reference this file.

## 1. Localized pages 500 locally: `Cannot find module './vendor-chunks/@formatjs.js'`

**Status:** Resolved · 2026-07-22

**Symptom (historical):** Under a local `next start` (production) **and**
`next dev`, every locale-rendered page returned HTTP 500 with:

```
Error: Cannot find module './vendor-chunks/@formatjs.js'
Require stack:
- .next/server/webpack-runtime.js
```

`/fr/*` and `/fa/*` failed outright; `/en/*` redirected (307).

**Resolution:** Deleting the local `.next` build cache and restarting the dev
server resolved the issue completely:

```bash
rm -rf .next
npm run dev
```

Verified working on 2026-07-22 for both `/fr` and `/fa` — full page load,
correct translations, correct RTL layout on `/fa`.

**Root cause:** Stale/corrupted local `.next` cache holding a reference to a
vendor chunk (`@formatjs.js`) that no longer matched the current build output.
Not a code, config, or dependency issue — confirmed no changes were needed to
`next.config.mjs`, `next-intl`/`@formatjs` versions, or
`serverComponentsExternalPackages`.

**Note for future occurrences:** If this resurfaces, `rm -rf .next` followed by a
dev server restart is the first thing to try before investigating further.
