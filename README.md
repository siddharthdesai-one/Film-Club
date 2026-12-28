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
3. It plays the best one. If the page doesn't load within 12 seconds, or (in the apps) no video shows up within 15
   seconds of the page appearing, or the video hasn't started 8 seconds after it showed up, or it buffers for 12
   seconds in a row (unless you're using that player yourself), Film Club closes it completely and tries the
   next one, from the same moment where possible. Each server is tried once per attempt, so it never loops. If none
   work you get one message with **Retry** and **Back**. If Film Club can't read a player (a plain browser), it never
   guesses that it failed; use **Change server**.

## One player at a time, three ways to play

Each video plays in exactly one player, using the first way that works:

- **A. Film Club player** (`mode: "app"`): a direct video/HLS link plays in Film Club's own `<video>`.
- **B. Film Club controls on the site's video**: only the server's player page is available, but the bridge inside it
  (`electron/frame-bridge.js`, placed in player pages by the desktop and TV apps) can drive its video and hide its
  controls with the player's own settings: JW Player `setControls(false)`, Video.js `controls(false)`, the `<video>`
  `controls` attribute, or, for players built from documented parts (Vidstack, Plyr, Artplayer), those parts. It then
  checks nothing clickable is left over the video, and keeps checking: if the site's controls ever come back, Film Club
  hands the video straight back (mode C). Film Club's controls work that same video; nothing is loaded twice.
- **C. Site player**: the server's controls can't be hidden that way. Its page fills the screen with its own controls,
  Film Club draws nothing over it, and remote keys go straight into it (OK plays/pauses, Left/Right skip, Back leaves).

Film Club never bypasses DRM, logins, embed rules or browser security to get mode A or B. Every server page starts as
C and switches to B only once the bridge confirms the site's controls are hidden, so two sets of controls never show.
The mode each server ended up in is remembered per server **and per platform** (TV app, macOS app, Windows app),
and servers whose video could skip and had subtitles rank a little higher. Settings › Servers shows it.

### Controls (modes A and B)

Play/pause, seek bar with elapsed and remaining time, back/forward 10 s, subtitles, audio track, quality, speed, next
episode and Change server. A control the video doesn't support is greyed out with the reason under it, and the remote
skips it (never a button that does nothing).

- **TV remote:** OK shows the controls with Play/Pause selected; then OK presses the selected button. Play/Pause always
  works. With the controls hidden, Left/Right jump 10 s; quick presses add up to one jump. On the seek bar, Left/Right
  move a preview (faster while held) and show the target time, OK jumps there, Back cancels. Back: closes a menu,
  then cancels a preview, then hides the controls, then leaves. Controls hide after 4 s (not while a menu is open or
  you're choosing a time).
- **Computer:** click or drag the seek bar (time shows on hover), click the picture to play/pause, double-click for
  full screen. Space play/pause, Left/Right 10 s, Up/Down volume, M mute, C subtitles, F full screen, Esc leaves full
  screen (shortcuts are off while typing). Controls and the cursor hide after 3 s without movement.
- **Live streams:** seeking stays inside the available window, with **Go to live**. A server that can't skip offers
  **Find a server that can**, which keeps your place.

### Subtitles

Film Club finds subtitle tracks in the video, in the site's player (including JW Player's subtitle files) and in files
you add (**.srt or .vtt**, by link, from a file, from a USB drive on the TV, or dragged onto the player on a computer).
It draws **one** subtitle layer itself, with the size, background, position and timing (0.25 s steps) from
Settings › Subtitles, and switches the site's own captions off. Your language and on/off choice are remembered.
Subtitles burned into the picture can't be turned off (and Film Club doesn't claim they can).

The old player (its page, video, audio and network) is removed before the next one is created, and nothing is
loaded in the background. On the TV, Home or sleep releases the video completely; it comes back at the same moment.

## Platforms

One shared app (React, built with Vite): catalogue, server ranking and fallback, subtitle reading, settings and watch
progress are the same everywhere. Each platform has its own thin layer, chosen at launch from how Film Club is running
(never from the screen size):

| | Android TV / Fire TV | macOS | Windows |
| --- | --- | --- | --- |
| Shell | Capacitor, Android System WebView | Electron (its own Chromium) | Electron (its own Chromium, no WebView2 needed) |
| Input | D-pad and remote only | mouse, trackpad, keyboard | mouse, keyboard |
| Player pages | bridge added to every frame at start | bridge added to every frame | same as macOS |
| System | Leanback launcher, 320×180 banner, no touch needed | menu bar, Cmd+, Settings, Cmd+F Search, Cmd+W, Cmd+Q, native full screen, Now Playing and media keys | Ctrl+, Settings, Ctrl+F Search, F11, Alt+F4, snapping, media keys and the system media overlay |
| Data | app storage | ~/Library/Application Support/Film Club (cache in ~/Library/Caches) | %APPDATA%\Film Club (cache in %LOCALAPPDATA%) |
| Needs | Android 9 (API 28) or newer; Settings warns if the WebView is older than Chrome 84 | macOS 11 Big Sur or newer, Apple Silicon and Intel (universal) | Windows 10 or 11, x64 and Arm |

The desktop apps remember the window's size and place (and move it back on screen if that monitor is gone), and keep
the display awake only while a video is playing. Mode A plays MP4/WebM, and HLS where the system supports it. DASH and
HEVC links are skipped where they can't be decoded (HEVC is checked before choosing a stream on Windows).

**Signing:** the installers are unsigned. macOS: right-click › Open the first time; to remove that step you need an
Apple Developer ID certificate, then notarisation (set `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`,
`APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` as GitHub secrets and drop `CSC_IDENTITY_AUTO_DISCOVERY: false`).
Windows: SmartScreen warns until the installer is signed with a code-signing certificate (`WIN_CSC_LINK`,
`WIN_CSC_KEY_PASSWORD`). The Windows uninstaller removes the app and its data.

Previews: add `?demo` to the address (e.g. `http://localhost:3000/?demo`) to open straight into a Guest profile, and
`?demo&tv` for the TV layout. Tests: `?demo&testembeds` (first server broken, second plays), `?demo&testswitch`
(12 test servers for switching), `?demo&testapp` (the Film Club player on a sample video) and `?demo&testsite`
(a site player Film Club can take over, one it can't, and a live stream).
