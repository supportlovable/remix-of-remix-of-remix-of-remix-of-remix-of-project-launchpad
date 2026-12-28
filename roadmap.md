# Tasks

## Youku website presentation
- [x] Charcoal theme and minimal header; the owner's hero carousel stays unchanged.
- [x] Hover cards on English movies and Luo uploads (home and /luo); play only for subscribers. Checked signed out on desktop and phone.
- [ ] Hover cards on the Luganda, Teso and search pages.
- [ ] Try preview playback with a real subscribed account.

## Public website protection
- [x] Block self-identified AI crawlers and copying tools; normal browsers, search engines and the apps still load.
- [x] API permission outages refuse access (503); owner asked whether to keep this or let valid keys keep working.
- [x] Crawler directives and API guide updated; /doc.md stays open for the assistant links.
- [ ] Stopping browser-like importers (including Lovable import) needs bot protection at the domain; waits on the owner's Cloudflare access.

## Deployment repair
- [x] Remove the inherited duplicate build, align Cloudflare output paths, exclude the browser-only decoder from server files, and verify a production build and deployment dry run (compressed upload reduced from 6,223 to 2,609 KiB).
- [x] Disable optional Cloudflare version preview URLs to avoid its 54-character Worker-name limit; production build and dry runs (including the exact CI-assigned name) pass, and generated settings preserve ordinary site deployment.
- [ ] Retry the live Cloudflare deployment from the latest commit; the new log confirms site upload succeeded but the long CI-assigned Worker name blocked preview URL activation.

## Current payment switch
- [x] Switch new Uganda mobile money payments to Relworx in the site.
- [ ] Relworx payments: the live Railway service still accepts only the old Firebase sign-in (answers "Sign in again" to movie-max-2027 accounts). Waits on the owner redeploying `railway-relworx/function.ts` on Railway.
- [x] Movie relay: built-in address is now `https://lovely-jalebi-3b6664.netlify.app` (real movie range streamed through it); catalog calls no longer spend relay allowance.
- [ ] Google branding: `/privacy` and `/terms` exist; home-page ownership waits on the owner verifying movie-max.site in Google Search Console.
- [ ] Confirm real mobile money and card payment completion (requires buyer approval; no real charge during checks).

- [x] Optimize the Netlify movie relay for immediate streaming, preserve exact MovieBox headers/Range behavior, and package a fresh deployable ZIP.
- [x] Add accurate SRT and VTT conversion, both subtitle download choices in the site and developer API, and verify real downloads.

- [ ] Repair developer poster delivery on independent deployments and show Google's detected-account sign-in button; verify image and chooser.

- [x] Point the site at `https://dapper-salmiakki-83a2e1.netlify.app`; the pre-save check now uses the entered address throughout, and a real movie streamed successfully through it.

- [x] Switch Uganda customer mobile money to pawaPay, preserving existing Relworx payment status and admin services; verify routing and provider requests. Live pawaPay lists Uganda Airtel and MTN; a real charge needs a signed-in buyer and phone approval.
- [x] Find a free non-Railway host with a static outgoing IP for the Relworx service: Oracle Always Free compute with a reserved IP; capacity, idle reclamation and Relworx allowlisting still apply.

- [x] Keep login posters on one side and polish the separate sign-in side; verify desktop and phone.

- [x] Replace invented developer background artwork with authentic released-movie posters and verify desktop/phone rendering.

## Developer companies, trial and dashboards
- [ ] Verify a live paid registration and signed-in admin actions (needs a real signed-in buyer and payment).
- [x] Build a polished developer dashboard with a collapsible sidebar, usage, keys, subscription and documentation areas.
- [x] Add a shareable signed-in company registration form with representative, country, contact and company profile.
- [x] Charge the USD 2.34 processing fee through every supported payment method and activate exactly seven days of unlimited API use only after confirmed payment.
- [x] Protect every developer API and media response with a valid key; expired access must return a subscribe message and developer-page link.
- [x] Add admin company/developer management with activation, deactivation, plan changes and a shareable registration link.
- [x] Add dashboard user/team management, roles and access controls with a polished navigation experience.
- [x] Capture and show desktop and phone screenshots of the finished developer dashboard.
- [x] Add focused tests and verify registration, payment gating, key creation, expiry and admin controls end to end where credentials permit.

## Card payment repair
- [x] Move card order creation, preparation, confirmation and activation to the original database, excluding orders from membership lists.
- [x] Make the card payment window landscape with side-by-side fields where space allows.
- [ ] Verify live secure card fields and payment completion (blocked: no Firebase buyer session; standalone Whop probe still shows loading placeholders).

- [x] App download banner restyled to match the MOVIE MAX TV banner (blue + curved circle), 15s timeout kept.

- [x] Explain where to obtain a Firebase export, including any billing requirement.

- [ ] Recover movie records manually (blocked: Firebase returns 429; ZIP has no data export and original-site caches contain no uploaded movies).
- [x] Build Movie max 2.6.0 Windows installer; browser download verified with exact filename and matching bytes.

- [ ] Copy Firebase movies and episodes, then enable verified database cutover (blocked by Firebase read quota).
- [x] Configure editable database defaults and preserve Firebase login.
- [x] Add private desktop subscription/role fallback; unit tests pass and unsigned requests are rejected.
- [ ] Verify signed-in copy and desktop paid-access flow with real records (blocked by Firebase read quota and unavailable Firebase user session).
- [x] Upload installer to public R2, keep project asset copy, provide downloadable setup and update all Windows download buttons.
- [ ] Activate new account checks on the desktop's active website (blocked: luofilm.site still returns 404 for the new endpoint; updated website must be deployed there).

- [x] Create home-page-only dark floating App Download banner (`AppDownloadBanner`, 5s timeout, website only, opens `/app`)
- [x] Include all people from the 6 uploaded MTN banners cleanly (dark theme, zero blur, no MTN logos) in the home App Download banner
- [x] Highlight "Up to 4K HD" quality for desktop on the banner (and verify `/app` desktop copy matches)
- [x] Verify desktop & phone views of the home banner via Playwright screenshots, verify 5s auto-timeout and `/app` link, and commit
## Uganda Relworx / Railway
- [x] Route Uganda mobile money to Relworx and preserve other-country pawaPay.
- [x] Deliver single-file secure Railway backend covering all documented Relworx services with setup guide.
- [x] Connect dashboard live Relworx transactions, Uganda withdrawals, and product tools.
- [x] Restyle Whop checkout surround with site branding, preserving hosted card fields.
- [x] Test routing, amount limits and backend security; public payment page checked on desktop/mobile.
- [ ] Verify signed-in dashboard and Whop window (blocked: Firebase user session and live checkout session unavailable).
- [ ] Connect and verify real payments (blocked: deployed Railway URL and configured credentials required).

## Single Railway function and matching card checkout
- [x] Deliver only one copy-paste Railway function with configuration notes inside it.
- [x] Replace the full card embed with custom Whop hosted fields styled to match the floating plan.
- [x] Bun function starts and rejects anonymous payouts; card ownership/pricing tests pass; desktop/mobile sign-in gate checked.
- [ ] Verify live custom card fields and payment completion (blocked: Firebase buyer session and configured Whop account required).
- Move site database (movies, subscriptions) to Supabase; key stored server-side like payment keys. Key saved; movie copy waits for the Firebase daily limit to reset (admin Settings → copy tool).

## Luganda page
- [x] VJ strip in one swipeable row under the hero, genre pills under it, poster grid with VJ tags; verified in the preview.

- [x] Luganda: VJ tag back in the upper-left corner of each poster (it had moved under the title); verified in the preview

## Card payments
- [x] Pay with card opens Whop's one-click checkout page; payment confirmed automatically.
- [ ] Owner deploys and (optionally) verifies the site domain in Whop — only needed for Apple Pay inside an embedded form.
- [x] Card one-click window same size as the mobile money window.

## API control
- [x] Unlimited admin-generated keys with per-key deactivation, master API switch, site whitelist (admin + developer), calling-site list, source-free addresses and guide; real API calls checked with a temporary key.
- [ ] Click through the admin "Site API" panel and the developer "Allowed sites" page while signed in (needs the owner's admin and a registered developer account).

## App rebuilds (phone, TV, desktop)
- [x] Phone app 1.1.0 rebuilt for movie-max.site and the new Firebase, signed with a new key (the old key was lost); in public/downloads.
- [x] New Movie max app for Android TV / Google TV with remote navigation; download on /app.
- [x] Windows desktop app 2.7.0 rebuilt, uploaded to R2 and linked from the download buttons.
- [ ] Try the phone, TV and Windows apps on real devices (cannot be run in the build sandbox).

## Full Youku look (owner: "import everything")
- [ ] Theme colours and font measured from Youku
- [ ] Header and labelled left sidebar
- [ ] Poster cards, rows and grids everywhere
- [ ] Play page for movies and series (catalog and uploads)
- [ ] Check computer and phone sizes; hero carousel design unchanged
