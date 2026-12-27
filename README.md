# Film Club 🎞️

A cosy, cinematic home for movies and TV, with the comfort features of Netflix and the warm look of Atlantic TV.
It runs on **Windows, macOS, Android TV / Fire TV / Google TV** and in any browser.

- **Local profiles** (up to 5, including Kids profiles), with no account or login. Everything stays on the device.
- **Continue Watching**, **My List**, likes, "Up next for you" and "Because you watch…" rows, per profile.
- **IMDb ratings** on every poster, plus a Top 10 list, cast, awards and episodes by season.
- **Press Play and it plays.** Film Club picks the best working source by itself: it favours ones with subtitles,
  skips sources that are blocked on your internet, and moves on by itself if one doesn't load.
  If you'd rather choose, **Sources** lists every website from [fmhy.net/video](https://fmhy.net/video)
  with its servers (mirror addresses), quality, subtitle and pop-up tags.
- **Stays current with FMHY.** Each copy re-reads fmhy.net/video twice a day, and a GitHub Action refreshes the
  bundled list daily.
- **Works without a VPN in India, automatically.** About once a day, while Film Club is open and idle, it quietly
  re-tests every source on *your* internet a few at a time, stops the moment you press a button or start watching,
  and uses the results to choose sources. A starting list tested on Jio (India) ships with the app.
- **Built for each device.** Remote-control navigation and large focus outlines on TV; hover previews and keyboard on
  computers; bottom tabs on phones. The desktop and TV apps block pop-up ads and stop players from redirecting you.

> Film Club doesn't host any video. It opens titles on third-party websites listed on fmhy.net/video, so
> availability, quality and ads depend on those sites. Title details come from Cinemeta (IMDb data).

---

## Get the apps

Upload this folder to a GitHub repository, then open the **Actions** tab and run **Build apps**. When it finishes,
download the installers from the run's *Artifacts* (or push a tag like `v1.0.0` to get a GitHub Release with them):

| Device | File | How to install |
| --- | --- | --- |
| Windows 10/11 | `Film-Club-Setup-…-x64.exe` | Run it. If SmartScreen warns you, choose *More info → Run anyway* (the app isn't code-signed). |
| macOS | `Film-Club-….dmg` | Drag Film Club to Applications. The first time, right-click it and choose **Open** (unsigned app). |
| Android TV / Google TV / Fire TV | `Film-Club-TV.apk` | Install the free **Downloader** app on the TV, enter the APK's download link, and allow "unknown sources" when asked. Film Club then appears on the TV home screen. |
| Samsung / LG TVs, phones, anything else | — | Run **Publish web version** (or let it run on push) and open the GitHub Pages address in the TV's browser. |

## Build it yourself

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run build          # the web version → dist/
npx serve dist         # open http://localhost:3000 (any static web server works)
```

Opening `dist/index.html` straight from the disk may not work. Serve the folder instead.

Desktop apps:

```bash
npm run setup:desktop  # adds Electron + the installer builder (large download)
npm run desktop        # try it
npm run dist:win       # or dist:mac → installers in release/
```

Android TV app (needs Java 17+ and the Android SDK):

```bash
npm run setup:tv
npm run tv:prepare     # creates android/ and turns it into a TV app (home-screen banner, remote, pop-up blocking)
npm run tv:apk         # → android/app/build/outputs/apk/debug/app-debug.apk
```

## Keeping sources fresh

- `npm run sources` re-reads fmhy.net/video into `public/sources.json` (GitHub runs this daily).
- `npm run reachability "India · Airtel"` tests every source from the network you run it on and writes
  `public/reachability.json`, the starting guess for new installs. It's optional: each device runs its own daily check.
- Direct players and the deep-link rules for FMHY sites live in `src/data/registry.js`. Add a site there to let
  Film Club open it straight on the right title.

## How picking a source works

1. Film Club builds a list of the video players that can open the title (they play inside Film Club). A player
   with several addresses appears once per address ("Server 1", "Server 2").
2. It ranks them by how each player actually did on this device (how many seconds it took to start and how much
   it buffered), subtitles (if your profile prefers them), 4K (only if you chose 4K), "no pop-ups", what worked or
   failed before, and whether the source answers on your internet.
3. It checks the top few at once and plays the best one that answers. If it doesn't load within 20 seconds, or no
   video starts, Film Club moves on by itself. In the apps it also moves on if the video hasn't got going after 15
   seconds, or buffers for 12 seconds in a row, and the next player carries on from the same moment. **Not working? Try another** and **Players** switch to another player
   right inside the player. Full FMHY websites aren't loaded into the player (they'd show a whole website instead of
   the video); on a computer they open in your browser from the Players list.

## Player controls

In the Windows, Mac and Android TV apps, Film Club shows its own controls over the video: play/pause, back/forward
10 seconds, a progress bar, subtitles and next episode. They work by placing a small script inside the player frame
(`electron/frame-bridge.js`) that drives the site's video. With the controls hidden, a remote's OK button
plays/pauses, Left/Right skip 10 seconds and Up/Down bring the controls back; media keys work too. In a plain
browser that isn't possible, so there you use the video's own controls.

Previews: add `?demo` to the address (e.g. `http://localhost:3000/?demo`) to open straight into a Guest profile, and
`?demo&tv` for the TV layout.
