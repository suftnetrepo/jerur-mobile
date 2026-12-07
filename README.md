# Church Finder — Mobile

A general-purpose Expo app for finding and following any church on the Jerur platform — think
ChurchTools/Life.Church's own apps, not a Winners-Chapel-specific app. `church-site` (the Next.js
website) stays permanently locked to Winners Chapel Peterborough; this app is the opposite: any
church on Jerur can be found, selected, and switched between.

## Stack

- **Expo Router**
- **axios** — `src/api/client.ts` talks to **Jerur directly**, not through a website proxy. See the
  big comment in that file for why that's safe: `nj-api-key` isn't an account-wide secret, it's a
  per-church identifier Jerur hands back publicly in its own search results.
- **TanStack React Query** — same custom-hooks-wrapping-useQuery/useMutation pattern as before
- **fluent-styles** — same UI package as `premeal-mobile` and the earlier version of this app
- **AsyncStorage** — persists which church is currently selected across app restarts
- **expo-location** — "show churches near me" support

## Setup

```bash
npm install
cp .env.example .env
# edit .env: EXPO_PUBLIC_JERUR_BASE_URL (Jerur's API, ending in /api) and
# EXPO_PUBLIC_CHURCH_SITE_URL (your deployed church-site, WITHOUT /api — only
# used by the four Winners-Chapel-specific submission routes, see below).
# Production bundles refuse to build with other shapes or local addresses.
npx expo start
```

Requires Node 22.18 or newer (the hymn generator and tests use Node's built-in TypeScript support).

```bash
npm test             # all tests (node:test, no extra dependencies)
npm run typecheck    # tsc --noEmit
```

## Hymn library

The Hymns feature ships ~2,700 hymns, fully offline. Its source is a Markdown hymnal,
one file per hymn, in `assets/hymns/<id>.md`. The source **and the lyric data generated
from it are not committed** (see `.gitignore`): publication of the hymn texts is pending the
project owner's authorisation and this repository is public. Hymn content must be placed in
`assets/hymns/` locally before building a release that should contain hymns.

```bash
npm run hymns:generate   # assets/hymns/*.md -> src/hymns/data/ (index.json, loaders.ts, songs/*.json)
npm run hymns:check      # verify the generated data matches the source (writes nothing)
```

- `npm install` runs the generator automatically (`postinstall`). On a checkout without
  `assets/hymns` it writes an **empty** library so the app still builds; the Hymns screen then
  shows "Hymns aren't available". Check for the `[hymns] WARNING` line before cutting a release.
- Generation is deterministic and fails loudly on duplicate ids, missing titles, empty verses or
  any unexpected Markdown structure. The only records skipped are listed in
  `KNOWN_INVALID_HYMNS` in `scripts/lib/hymn-markdown.mjs` (`99998`, a test entry, and `20228`,
  an empty placeholder).
- Duplicate records are merged at build time (`scripts/lib/hymn-dedup.mjs`): identical lyrics
  under different numbers, and longer versions of the same numbered hymn (`039` / `039.15`).
  One entry is listed, other numbers still find it, and the Markdown is never changed.
  `npm run hymns:duplicates` lists what was merged.
- Titles are shown in consistent title case (`scripts/lib/hymn-title.mjs`), formatted once at
  generation time; only letter case changes, and each song keeps its `sourceTitle` exactly as in
  the Markdown.
- `index.json` (ids + titles) is all the list and search ever load. Each hymn's lyrics are a
  separate module behind a lazy `require` in `loaders.ts`, evaluated only when that hymn opens.
- Copyright classification is stored per hymn as metadata (`copyright.classification`); it is
  not used to hide anything. Attribution, copyright and disclaimers are shown in the reader and
  included when sharing.
- Cloud builds (e.g. EAS) only see committed files, so they need the hymn source supplied
  separately (see "Release builds: required content" below). A production bundle without the
  full library is refused rather than shipped empty.

## Bible library

The Bible ships four public-domain translations, fully offline: **KJV** (default), **ASV**,
**WEB** and **YLT**. The source is vendored in `assets/bible-sources/` (gzipped `t_kjv.js`,
`t_asv.js`, `t_web.js`, `t_ylt.js`, `key_english.js`, `bible_version_key.js`) and pinned by
SHA-256 in `assets/bible-sources/sources.json`. The data generated from it is not committed;
`npm install` regenerates it (`postinstall`).

```bash
npm run bible:generate   # assets/bible-sources -> src/bible/data/ (metadata.json, verse-counts.json, loaders.ts, <version>/<book>.json)
npm run bible:check      # verify the generated data matches the source (writes nothing)
npm run bible:vendor -- --from <path-to>/jerur/assets/data/bibles   # refresh the vendored source (rare)
```

- Output: `metadata.json` (books, chapter counts, translations, omitted verses), `verse-counts.json`
  (verse counts per translation, book and chapter) and 264 book files (66 books x 4 translations),
  each holding that book's chapters as arrays of verse text. Verse *n* is at index *n - 1*.
- The start, book, chapter and verse screens read only `metadata.json` and `verse-counts.json`.
  Each book file sits behind a lazy `require` in `loaders.ts`, so opening a chapter loads only
  that book of the selected translation.
- Only these four translations are accepted; any other (e.g. BBE) fails the build. The source
  folder `bibles json` (corrupted JSON) must not be used. Vendor from the `.js` sources instead.
- KJV, ASV and YLT text is used exactly as in the source; KJV is identical to the text the app
  shipped before. WEB gets three fixes for conversion errors, and nothing else: escaped quote
  marks (`\"` → `"`) are restored, inline editorial footnotes in braces (`{TR adds …}`) are
  removed (keeping a space where a note sat between two words), and a stray `&gt;` left at the
  start of 117 Psalms, where this source edition dropped the Psalm titles, is removed. Tests
  check that every word of the WEB source outside the notes is kept. The source's own spacing
  and the Song of Solomon speaker labels ("Beloved", "Lover", "Friends") are left as they are.
- Verses a translation leaves out are never filled from another translation. They are listed
  with a reason in `KNOWN_OMITTED_VERSES` (`scripts/lib/bible-source.mjs`) and the reader shows
  them as a verse number with a dash:
  - all translations: 3 John 1:15 (an empty placeholder; the chapter has 14 verses);
  - WEB: Luke 17:36, Acts 8:37, 15:34 and 24:7 (footnote-only), and Romans 16:25–27 (WEB prints
    this doxology at the end of Romans 14).

  The build fails on any other empty or missing verse, a verse outside the KJV versification,
  duplicated or out-of-order rows, or leftover corrupted characters or HTML markup.
- The reader's translation is chosen from the badge in its header and saved on the device
  (`bible-reader-version`, default KJV). Shared text and text added to notes carry the
  translation label, e.g. `John 3:16 (WEB)`.

## Release builds: required content

A production build must contain all 2,640 unique hymns (2,732 numbers) and all 264 Bible book files. `metro.config.js`
runs `scripts/verify-release-content.mjs` before every production JS bundle (native release
builds via `expo export:embed --dev false`, `expo export`, EAS builds and EAS Update) and stops
the build if anything is missing, e.g. an empty hymn library on a checkout without
`assets/hymns`. Development (`expo start`) is not affected. Run it by hand with
`npm run release:verify`.

EAS (not set up in this repo yet: no `eas.json` or project id) never sees the hymn source,
because it isn't in Git. When EAS is set up, provide the source as a private EAS *file*
variable. Creating it uploads the hymn texts to EAS, so it needs the project owner's approval:

```bash
tar -czf hymns.tar.gz -C assets hymns
eas env:create --name JERUR_HYMNS_ARCHIVE --type file --value ./hymns.tar.gz --visibility secret --environment production
```

`eas-build-pre-install` (`scripts/eas-restore-hymns.mjs`) unpacks it into `assets/hymns` before
install; `postinstall` generates the library; `eas-build-post-install` re-checks the content
(skipped only for the `development` profile, whose JavaScript comes from Metro).

## The core flow — read this before touching anything else

1. **First launch, or no church selected yet** → `app/(select-church)/index.tsx`. Search by name/
   city/postcode (debounced, same pattern as premeal's address search), or tap "Show churches near
   me" to search by radius using the device's GPS. Both hit Jerur's public `/church/search` endpoint
   — no key needed for search itself.
2. Each result includes an `externalId` — an encrypted version of that church's real id. Tapping a
   result calls `selectChurch()` (`src/church/SelectedChurchContext.tsx`), which:
   - persists `{ externalId, name, address, ... }` to AsyncStorage
   - calls `setActiveChurchKey()` so every future request attaches that church's `nj-api-key` header
   - clears the React Query cache (nothing cached under the old church applies to the new one)
3. `app/_layout.tsx`'s `RouteGuard` — same shape as `premeal-mobile`'s onboarding gate, just checking
   "is a church selected" instead of "has onboarded" — forces the user into `(select-church)` if
   nothing's picked yet, and out of it into the main app once something is.
4. Home screen shows the selected church's name at the top with a **Change** control, which clears
   the selection and sends the user back through step 1 with a different church in mind — this is the
   "leads to another search" behavior you described from the ChurchTools/Life.Church references.

## What's real vs. what's deferred (and why)

**Real:** the entire search → select → persist → key-per-request → switch flow above. Every read
screen (Home, Events, Fellowship, Service Times, About) pulls real data for whichever church is
currently selected, through `src/api/church.ts`, which now calls Jerur's actual route paths
(`/church/get`, `/regularService/get`, `/fellowship/get`, `/event/get`, etc.) directly.

**Also real, as of this pass:** member self-service. `app/(app)/account.tsx` handles registration
and PIN-based login against the new `/member/register` and `/member/login` Jerur routes (see the
`jerur-api-patch` delivered separately — this only works once that patch is merged into the backend).
`app/(app)/check-in.tsx` lets a logged-in member submit their own attendance
(`/attendance/submit`), picking a service, a status from the real `Attendance` model's enum, an
optional message, and a "pastor should reach out" flag. The member's session token
(`src/member/member-session-storage.ts`, via `expo-secure-store`) is cleared automatically whenever
the selected church changes — a member registered at one church has no session at another.

**Deferred, on purpose — confirmed with the client, not an oversight:**
- **Contact / Prayer Request / Testimony / WOFBI Registration** still post to `church-site`'s
  Winners-Chapel-specific Brevo email routes. There's no Jerur equivalent for these — `contact/create`
  and `testimony/create` in Jerur require a logged-in **staff** session (`getUserSession`), not a
  public visitor submission. Until Jerur exposes a public submission endpoint keyed by the selected
  church's `email` field, these four screens only make sense for Winners Chapel. **They are not yet
  gated to only show for Winners Chapel** — that's the next thing to do once the plan for these is
  settled, so they don't silently misfire for a different selected church.
- **Attendance / check-in** — UI is built (`app/(app)/check-in.tsx`), calling `/attendance/submit`
  with a member session token. This only works once the `jerur-api-patch` (delivered separately,
  containing `member/register`, `member/login`, `attendance/submit`, and the `Member` model's PIN
  hashing change) is merged into the actual Jerur backend — until then this screen will error on
  submit with a 404/401 depending on what's live.

## Keeping in sync

`src/api/types.ts` mirrors the real Jerur/Church model shapes by hand. If a model changes on the
backend, update this file to match.
