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
- **Video servers live in one file: `src/data/servers.json`** (name, addresses, `mode`, `priority`, `enabled`, link
  templates). Lower `priority` plays first. On each device, **Settings › Servers** can re-order them, switch them
  on/off and test them. Deep-link rules for FMHY sites live in `src/data/registry.js`.

## How picking a server works

1. Film Club starts from the order in `servers.json` (or your own order from Settings › Servers), then moves servers
   up or down by what this device has seen: success rate, seconds to start, buffering, subtitles (if your profile
   prefers them) and whether the server answers on your internet. The server of a player that worked last time gets a
   small boost. A server that fails 3 times in a row rests for 6 hours (it moves to the back, it isn't removed).
2. Before playing, it checks the top six with one small request each (never by playing a video). Servers that don't
   answer move to the back.
3. It plays the best one. If the page doesn't load within 12 seconds, or (in the apps) the video hasn't started 8
   seconds after the page loaded, or it buffers for 12 seconds in a row, Film Club closes it completely and tries the
   next one, from the same moment where possible. Each server is tried once per attempt, so it never loops. If none
   work you get one message with **Retry** and **Back**. If Film Club can't read a player (a plain browser), it never
   guesses that it failed; use **Change server**.

## One player at a time

There are two kinds of player, and Film Club picks the kind before playback starts:

- **Film Club player** (`mode: "app"`): for a direct video/HLS link. Film Club's own controls: OK shows them or
  plays/pauses, Left/Right skip 10 seconds (faster when held), Back hides the controls and then leaves; subtitles,
  audio tracks, quality, next episode and Change server. Controls hide after 4 seconds. The video is fully released
  when you leave or switch.
- **Server's own player** (`mode: "embed"`, all of today's servers): the server's page fills the screen with its own
  controls, and Film Club draws nothing over it. Remote keys go straight into it (the apps add a small bridge,
  `electron/frame-bridge.js`, so OK plays/pauses, Left/Right skip and Back always returns to the title's details).
  **Change server** for these is on the details page, so nothing covers the video.

The old player (its page, video, audio and network) is removed before the next one is created, and nothing is
loaded in the background.

Previews: add `?demo` to the address (e.g. `http://localhost:3000/?demo`) to open straight into a Guest profile, and
`?demo&tv` for the TV layout. Tests: `?demo&testembeds` (first server broken, second plays), `?demo&testswitch`
(12 test servers for switching) and `?demo&testapp` (the Film Club player on a sample video).
