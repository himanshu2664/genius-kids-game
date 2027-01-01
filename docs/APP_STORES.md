# App-store versions

Genius Kids is already an installable web app (PWA): on Android and desktop Chrome the menu shows **Install the app**; on iPhone and iPad, Safari's Share button → Add to Home Screen. It opens full-screen and works offline for guest play.

Store versions wrap this same web app. Nothing is published until you have the accounts below.

## What you need
| Store | Account | Cost (2026) |
|---|---|---|
| Google Play | Google Play Console developer account | one-time fee |
| Apple App Store | Apple Developer Program | yearly fee |

Both stores have extra rules for apps made for children:
- **Google Play, Families policy:** target age groups declared in the console; only approved ad networks (we have no ads); a privacy policy; data safety form.
- **Apple, Kids Category:** no third-party analytics or ads; parental gate before links out, purchases or settings; a privacy policy.
Genius Kids already avoids ads, tracking and real names. The grown-ups' area would need a **parental gate** (for example, a simple "ask a grown-up" sum) in the store versions.

## How to wrap
1. **Android:** use Bubblewrap (a Trusted Web Activity). It wraps the live site, so game updates need no new store release. Steps: install Bubblewrap, run `bubblewrap init --manifest https://<your-site>/manifest.webmanifest`, build, then add the generated `assetlinks.json` to the site at `/.well-known/assetlinks.json`.
2. **iPhone and iPad:** use Capacitor with the built `client/dist` folder inside the app. Apple does not accept apps that are only a website, so the app must work offline (guest play does) and feel native (full-screen, no browser bars).
3. Store listing: screenshots from `npm run smoke` (in `test-results/`), the icon in `client/public/icons/`, age rating questionnaires, privacy policy link.

## Before submitting
- Legal review of the privacy policy for children (COPPA in the US, GDPR-K in the EU/UK, DPDP in India).
- A parental gate in front of the grown-ups' area and any outside links.
- Test on at least one low-end Android phone and one older iPad.
