// Film Club frame bridge. The desktop app and the Android TV app place this script inside every frame of
// a server's player page. It works in one of two ways, chosen per video by Film Club:
//
//  Site player (mode C, the default): the site's own controls stay. The bridge only turns the TV remote into
//    those controls (OK = play/pause, Left/Right = skip, faster while held) and tells Film Club whether the
//    video is there and playing, so a server that never starts can be skipped and your place saved.
//
//  Film Club controls on the site's video (mode B): when Film Club asks ("takeover"), the bridge hides the
//    site's controls using the player's own settings (JW Player setControls(false), Video.js controls(false),
//    the <video> controls attribute) or, for players whose interface is built from documented parts
//    (Vidstack, Plyr, Artplayer), by hiding those parts. It then checks nothing clickable is left over the
//    video; if something is, it puts everything back and says no (Film Club stays in mode C).
//    In mode B it reports what the video supports (seeking, live window, subtitle and audio tracks, quality
//    levels, speed), obeys Film Club's commands on the same video (never a second copy), and sends the
//    subtitle lines so Film Club draws one subtitle layer itself. Keys pressed inside the frame go to Film Club.
//
// It never touches DRM, logins, embed rules or browser security: if a player can't be controlled this way
// it is simply left alone.
//
// Messages: frame -> Film Club  {__fc:'hello'} {__fc:'state',...} {__fc:'caps',...} {__fc:'takeover',ok,why}
//                               {__fc:'cues',id,cues:[[start,end,text]]} {__fc:'key',key,keyCode,repeat}
//                               {__fc:'back'} {__fc:'touch'}
//           Film Club -> frames {__fc:'cmd', a:'toggle'|'play'|'pause'|'seek'|'seekTo'|'goto'|'sub'|'audio'|
//                                'quality'|'rate'|'volume'|'mute'|'takeover'|'release', ...}
// Keep this file plain ES5 and ASCII: it is embedded as a string in the Android app.
(function () {
  // In Film Club's own page this only notes that the bridge is available (so the player knows it can read embeds).
  if (window === window.top) { window.__fcBridgeReady = 1; return; }
  if (window.__fcBridge) return;
  window.__fcBridge = 1;

  function post(target, msg) { try { target.postMessage(msg, '*'); } catch (e) {} }
  post(window.top, { __fc: 'hello' });

  function mainVideo() {
    var list = document.getElementsByTagName('video');
    var best = null;
    var bestScore = -1;
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      var r = v.getBoundingClientRect();
      var s = r.width * r.height + (v.paused ? 0 : 1e8) + (v.duration > 60 ? 1e7 : 0);
      if (s > bestScore) { bestScore = s; best = v; }
    }
    return best;
  }

  var started = [];
  var stalls = 0;
  var bufferingSince = 0;
  var failed = false;
  var toldParent = false;
  var childWithVideo = null;
  var taken = false;        // mode B: Film Club's controls are in charge
  var undo = [];            // how to put the site's controls back
  var subOn = null;         // the text track whose lines Film Club is drawing
  var sentCues = -1;
  var lastSend = 0;

  document.addEventListener('waiting', function () { if (!bufferingSince) bufferingSince = Date.now(); stalls++; send(); }, true);
  document.addEventListener('playing', function () { bufferingSince = 0; send(); }, true);
  document.addEventListener('canplay', function () { bufferingSince = 0; }, true);
  document.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'VIDEO') { failed = true; send(); } }, true);
  document.addEventListener('timeupdate', function () { if (taken && Date.now() - lastSend > 240) send(); }, true);
  document.addEventListener('loadedmetadata', function () { setTimeout(caps, 300); }, true);

  function liveWindow(v) {
    if (v.duration !== Infinity) return null; // not live (or not loaded yet)
    try { if (v.seekable && v.seekable.length) return [v.seekable.start(0), v.seekable.end(v.seekable.length - 1)]; } catch (e) {}
    return [0, 0];
  }

  function send() {
    var v = mainVideo();
    if (!v) return;
    lastSend = Date.now();
    if (!toldParent && window.parent !== window) { toldParent = true; post(window.parent, { __fc: 'hasvideo' }); }
    // start playback by itself the first time the video shows up (a remote can't click into the site)
    if (started.indexOf(v) < 0) { started.push(v); if (v.paused) { try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} } }
    post(window.top, {
      __fc: 'state',
      t: v.currentTime || 0,
      d: isFinite(v.duration) ? v.duration : 0,
      live: liveWindow(v),
      paused: !!v.paused,
      ended: !!v.ended,
      buffering: !v.paused && (v.readyState < 3 || bufferingSince > 0),
      bufferingFor: bufferingSince ? (Date.now() - bufferingSince) / 1000 : 0,
      stalls: stalls,
      error: failed || !!v.error,
      rate: v.playbackRate || 1,
      vol: v.volume,
      muted: !!v.muted,
      taken: taken
    });
    if (taken && subOn) sendCues();
  }

  // ---------------- what the player is, and what it can do ----------------
  function jw() { try { if (window.jwplayer) { var j = window.jwplayer(); if (j && j.getContainer && j.getContainer()) return j; } } catch (e) {} return null; }
  function vjs() {
    try {
      if (window.videojs && window.videojs.getPlayers) { var ps = window.videojs.getPlayers(); for (var k in ps) if (ps[k] && ps[k].controls) return ps[k]; }
    } catch (e) {}
    return null;
  }
  // hls.js keeps quality and audio lists; pages often keep it on window
  function hlsjs() {
    var names = ['hls', 'Hls_instance', 'hlsPlayer', 'player', 'art'];
    try {
      for (var i = 0; i < names.length; i++) {
        var o = window[names[i]];
        if (o && o.hls) o = o.hls;
        if (o && typeof o === 'object' && o.levels && 'currentLevel' in o && typeof o.loadSource === 'function') return o;
      }
    } catch (e) {}
    return null;
  }
  function q(sel) { try { return document.querySelector(sel); } catch (e) { return null; } }
  function library() {
    if (jw()) return 'jwplayer';
    if (vjs()) return 'videojs';
    if (q('[data-media-player], media-player')) return 'vidstack';
    if (q('.plyr')) return 'plyr';
    if (q('.art-video-player')) return 'artplayer';
    var v = mainVideo();
    return v && v.controls ? 'native' : 'custom';
  }

  function textTracks(v) {
    var out = [];
    var list = v.textTracks || [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (t.kind === 'subtitles' || t.kind === 'captions') out.push({ id: 'n' + i, label: t.label || t.language || ('Track ' + (out.length + 1)), lang: t.language || '', via: 'native' });
    }
    if (!out.length) {
      var j = jw();
      if (j && j.getCaptionsList) {
        var c = j.getCaptionsList() || [];
        for (var k = 1; k < c.length; k++) out.push({ id: 'j' + k, label: c[k].label || ('Track ' + k), lang: c[k].language || '', via: 'jw' });
      }
    }
    return out;
  }
  function audioTracks(v) {
    var out = [];
    var j = jw();
    var h = hlsjs();
    if (j && j.getAudioTracks && (j.getAudioTracks() || []).length > 1) {
      var a = j.getAudioTracks(); var cur = j.getCurrentAudioTrack();
      for (var i = 0; i < a.length; i++) out.push({ id: 'j' + i, label: a[i].name || a[i].language || ('Audio ' + (i + 1)), on: i === cur });
    } else if (h && h.audioTracks && h.audioTracks.length > 1) {
      for (var k = 0; k < h.audioTracks.length; k++) out.push({ id: 'h' + k, label: h.audioTracks[k].name || h.audioTracks[k].lang || ('Audio ' + (k + 1)), on: k === h.audioTrack });
    } else if (v.audioTracks && v.audioTracks.length > 1) {
      for (var m = 0; m < v.audioTracks.length; m++) out.push({ id: 'n' + m, label: v.audioTracks[m].label || v.audioTracks[m].language || ('Audio ' + (m + 1)), on: v.audioTracks[m].enabled });
    }
    return out;
  }
  function qualities() {
    var out = [];
    var j = jw();
    var h = hlsjs();
    if (j && j.getQualityLevels && (j.getQualityLevels() || []).length > 1) {
      var l = j.getQualityLevels(); var cur = j.getCurrentQuality();
      for (var i = 0; i < l.length; i++) out.push({ id: 'j' + i, label: l[i].label || ('Level ' + i), on: i === cur });
    } else if (h && h.levels && h.levels.length > 1) {
      out.push({ id: 'h-1', label: 'Auto', on: h.autoLevelEnabled });
      for (var k = h.levels.length - 1; k >= 0; k--) out.push({ id: 'h' + k, label: h.levels[k].height ? h.levels[k].height + 'p' : ('Level ' + k), on: !h.autoLevelEnabled && h.currentLevel === k });
    }
    return out;
  }

  function caps() {
    var v = mainVideo();
    if (!v) return;
    var live = liveWindow(v);
    var seek = live ? (live[1] - live[0] > 30) : (isFinite(v.duration) && v.duration > 0 && v.seekable && v.seekable.length > 0);
    post(window.top, {
      __fc: 'caps',
      lib: library(),
      d: isFinite(v.duration) ? v.duration : 0,
      live: live,
      seek: !!seek,
      rate: !live,
      tracks: textTracks(v),
      audio: audioTracks(v),
      quality: qualities(),
      thumbs: false,
      taken: taken
    });
  }

  // ---------------- mode B: hide the site's controls, check, or put them back ----------------
  // Interface parts of players that are built from documented, named parts (and their own caption text,
  // since Film Club draws the subtitles in mode B).
  var PARTS = {
    vidstack: '.vds-video-layout, .vds-audio-layout, .vds-plyr-layout, media-video-layout, media-plyr-layout, .vds-controls, media-controls, .vds-gestures, media-gesture, .vds-captions, media-captions, [data-media-captions], .vds-buffering-indicator, .vds-poster, media-poster, .vds-button, .vds-menu',
    plyr: '.plyr__controls, .plyr__control--overlaid, .plyr__captions, .plyr__poster, .plyr__menu',
    artplayer: '.art-bottom, .art-mask, .art-subtitle, .art-notice, .art-loading, .art-layers, .art-contextmenus, .art-settings, .art-info',
    jwplayer: '.jw-controls, .jw-display, .jw-controlbar, .jw-overlays, .jw-title, .jw-logo',
    videojs: '.vjs-control-bar, .vjs-big-play-button, .vjs-text-track-display, .vjs-loading-spinner, .vjs-poster'
  };
  function hideParts(lib) {
    if (!PARTS[lib]) return;
    var s = document.createElement('style');
    s.setAttribute('data-fc', '1');
    s.textContent = PARTS[lib] + ' { display: none !important; } ';
    (document.head || document.documentElement).appendChild(s);
    undo.push(function () { if (s.parentNode) s.parentNode.removeChild(s); });
  }
  function hideSiteControls() {
    var v = mainVideo();
    var lib = library();
    if (lib === 'custom' && !leftover(v)) return { ok: true, lib: lib }; // a bare video: nothing to hide
    if (lib === 'custom') return { ok: false, why: 'its controls are its own design, with no setting to hide them' };
    try {
      var j = jw();
      if (lib === 'jwplayer' && j && j.setControls) { j.setControls(false); undo.push(function () { try { j.setControls(true); } catch (e) {} }); }
      var p = vjs();
      if (lib === 'videojs' && p) { p.controls(false); undo.push(function () { try { p.controls(true); } catch (e) {} }); }
    } catch (e) {}
    if (v && v.controls) { v.controls = false; undo.push(function () { v.controls = true; }); }
    hideParts(lib);
    var left = leftover(v);
    if (left) { restore(); return { ok: false, why: 'some of its controls (' + left + ') can\'t be hidden' }; }
    return { ok: true, lib: lib };
  }
  // anything still clickable lying over the video? (counted even while the site has faded it out)
  function leftover(v) {
    if (!v) return 'no video';
    var vr = v.getBoundingClientRect();
    var els = document.querySelectorAll('button, [role="button"], [role="slider"], input[type="range"], select');
    var n = 0;
    var name = '';
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      var r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.right < vr.left || r.left > vr.right || r.bottom < vr.top || r.top > vr.bottom) continue;
      var cs = window.getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      n++;
      if (!name) name = (e.getAttribute('aria-label') || e.textContent || e.tagName).replace(/\s+/g, ' ').slice(0, 30);
    }
    return n > 1 ? n + ' buttons, e.g. "' + name + '"' : '';
  }
  function restore() {
    while (undo.length) { try { undo.pop()(); } catch (e) {} }
    taken = false;
    setSub(null);
  }
  // Keep checking while Film Club's controls are in charge: if the site's own controls come back (some only
  // appear on pause, or after a while), hand the video straight back to the site so two sets never show.
  function watchLeftovers() {
    if (!taken) return;
    var left = leftover(mainVideo());
    if (left) {
      restore();
      post(window.top, { __fc: 'takeover', ok: false, why: 'its own controls (' + left + ') came back', lib: library(), back: true });
    }
  }
  setInterval(watchLeftovers, 2000);
  document.addEventListener('pause', function () { setTimeout(watchLeftovers, 400); }, true);

  // ---------------- subtitles Film Club draws (mode B) ----------------
  function trackById(v, id) {
    if (!id || id.charAt(0) !== 'n') return null;
    return (v.textTracks || [])[parseInt(id.slice(1), 10)] || null;
  }
  function setSub(id) {
    var v = mainVideo();
    if (!v) return;
    var list = v.textTracks || [];
    var want = trackById(v, id);
    // only one subtitle layer: the site's own captions go off, the chosen track is read but not drawn by the site
    for (var i = 0; i < list.length; i++) { try { list[i].mode = list[i] === want ? 'hidden' : 'disabled'; } catch (e) {} }
    var j = jw();
    try { if (j && j.setCurrentCaptions) j.setCurrentCaptions(0); } catch (e) {}
    // JW Player: read the subtitle file it lists, so Film Club draws it; if the file can't be read, JW shows it itself
    if (j && id && id.charAt(0) === 'j') {
      var k = parseInt(id.slice(1), 10);
      var item = (j.getCaptionsList() || [])[k] || {};
      var file = item.id && /^(https?:)?\/\//.test(item.id) ? item.id : item.file;
      var siteShows = function () { try { j.setCurrentCaptions(k); } catch (e) {} post(window.top, { __fc: 'cuesraw', id: id, text: '', site: true }); };
      if (file && window.fetch) {
        fetch(file, { credentials: 'omit' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (txt) {
          if (txt && txt.indexOf('-->') > 0) post(window.top, { __fc: 'cuesraw', id: id, text: txt.slice(0, 2000000) }); else siteShows();
        }, siteShows);
      } else siteShows();
    }
    subOn = want;
    sentCues = -1;
    if (want) { sendCues(); setTimeout(sendCues, 800); }
  }
  function sendCues() {
    var t = subOn;
    if (!t || !t.cues) return;
    if (t.cues.length === sentCues) return;
    sentCues = t.cues.length;
    var out = [];
    for (var i = 0; i < t.cues.length && i < 6000; i++) { var c = t.cues[i]; out.push([c.startTime, c.endTime, c.text || '']); }
    var v = mainVideo();
    var list = v ? v.textTracks : [];
    var idx = -1;
    for (var k = 0; k < list.length; k++) if (list[k] === t) idx = k;
    post(window.top, { __fc: 'cues', id: 'n' + idx, cues: out });
  }
  setInterval(function () { if (taken && subOn) sendCues(); }, 1500);

  // ---------------- commands from Film Club ----------------
  function wake(v) {
    if (taken) return; // mode B: the site's controls stay hidden
    try {
      var r = v.getBoundingClientRect();
      var ev = new MouseEvent('mousemove', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height * 0.8 });
      v.dispatchEvent(ev);
      document.dispatchEvent(ev);
    } catch (e) {}
  }
  function clampTime(v, t) {
    var lw = liveWindow(v);
    if (lw) return Math.max(lw[0], Math.min(lw[1] - 1, t));
    return Math.max(0, Math.min((v.duration || 1e9) - 0.5, t));
  }
  function act(m) {
    var v = mainVideo();
    if (v) {
      try {
        var a = m.a;
        if (a === 'toggle') { if (v.paused) v.play(); else v.pause(); }
        else if (a === 'play') v.play();
        else if (a === 'pause') v.pause();
        else if (a === 'seek') v.currentTime = clampTime(v, v.currentTime + m.d);
        else if (a === 'seekTo') { if (m.t > 0 && (!v.duration || m.t < v.duration - 5)) v.currentTime = m.t; }
        else if (a === 'goto') v.currentTime = clampTime(v, m.t);
        else if (a === 'rate') v.playbackRate = m.r;
        else if (a === 'volume') { v.volume = Math.max(0, Math.min(1, m.v)); if (m.v > 0) v.muted = false; }
        else if (a === 'mute') v.muted = m.on == null ? !v.muted : !!m.on;
        else if (a === 'sub') setSub(m.id);
        else if (a === 'audio') {
          var id = String(m.id); var n = parseInt(id.slice(1), 10); var j = jw(); var h = hlsjs();
          if (id.charAt(0) === 'j' && j) j.setCurrentAudioTrack(n);
          else if (id.charAt(0) === 'h' && h) h.audioTrack = n;
          else if (v.audioTracks) for (var i = 0; i < v.audioTracks.length; i++) v.audioTracks[i].enabled = i === n;
          setTimeout(caps, 500);
        } else if (a === 'quality') {
          var qid = String(m.id); var qn = parseInt(qid.slice(1), 10); var jj = jw(); var hh = hlsjs();
          if (qid.charAt(0) === 'j' && jj) jj.setCurrentQuality(qn);
          else if (qid.charAt(0) === 'h' && hh) { if (qn < 0) hh.currentLevel = -1; else hh.currentLevel = qn; }
          setTimeout(caps, 500);
        } else if (a === 'caps') caps();
        else if (a === 'takeover') {
          var r = taken ? { ok: true } : hideSiteControls();
          if (r.ok) taken = true;
          post(window.top, { __fc: 'takeover', ok: r.ok, why: r.why || '', lib: library() });
          if (r.ok) { if (v.paused && !m.keepPaused) { try { var pp = v.play(); if (pp && pp.catch) pp.catch(function () {}); } catch (e) {} } caps(); }
        } else if (a === 'release') restore();
      } catch (e) {}
      wake(v);
      setTimeout(send, 50);
      return;
    }
    // the real player is often one more frame down: pass the command on
    var frames = document.getElementsByTagName('iframe');
    for (var f = 0; f < frames.length; f++) post(frames[f].contentWindow, m);
  }

  // ---------------- the remote, inside the site's player (mode C) ----------------
  var held = { key: '', count: 0, at: 0 };
  var lastTouch = 0;
  function seekStep(key, repeat) {
    var now = Date.now();
    if (key !== held.key || now - held.at > 700 || !repeat) held.count = 0;
    held.key = key; held.at = now; held.count++;
    return held.count > 24 ? 60 : held.count > 12 ? 30 : held.count > 5 ? 20 : 10; // faster the longer it's held
  }
  function handleKey(key, repeat) {
    var v = mainVideo();
    if (!v) {
      if (childWithVideo) { post(childWithVideo, { __fc: 'key', key: key, repeat: repeat }); return true; }
      return false;
    }
    if (key === 'Enter' || key === ' ' || key === 'MediaPlayPause') { if (!repeat) act({ a: 'toggle' }); return true; }
    if (key === 'MediaPlay') { act({ a: 'play' }); return true; }
    if (key === 'MediaPause' || key === 'MediaStop') { act({ a: 'pause' }); return true; }
    if (key === 'ArrowLeft' || key === 'MediaRewind') { act({ a: 'seek', d: -seekStep(key, repeat) }); return true; }
    if (key === 'ArrowRight' || key === 'MediaFastForward') { act({ a: 'seek', d: seekStep(key, repeat) }); return true; }
    if (key === 'ArrowUp' || key === 'ArrowDown') { wake(v); return true; }
    return false;
  }
  var REMOTE = { Enter: 1, ' ': 1, ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, MediaPlayPause: 1, MediaPlay: 1, MediaPause: 1, MediaStop: 1, MediaRewind: 1, MediaFastForward: 1 };
  window.addEventListener('keydown', function (e) {
    // Back always leaves the player for the title's details page (handled by Film Club)
    if (e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack' || e.keyCode === 10009 || e.keyCode === 461) {
      post(window.top, { __fc: taken ? 'key' : 'back', key: 'Escape', keyCode: 27 }); e.preventDefault(); e.stopPropagation(); return;
    }
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    // mode B: every key belongs to Film Club's controls
    if (taken) {
      if (e.key.length === 1 || REMOTE[e.key] || /^(Arrow|Media|F\d)/.test(e.key)) {
        post(window.top, { __fc: 'key', key: e.key, keyCode: e.keyCode, repeat: e.repeat });
        e.preventDefault(); e.stopPropagation();
      }
      return;
    }
    if (!REMOTE[e.key]) return;
    // the person is using this player: Film Club won't skip it behind their back
    if (Date.now() - lastTouch > 3000) { lastTouch = Date.now(); post(window.top, { __fc: 'touch' }); }
    if (handleKey(e.key, e.repeat)) { e.preventDefault(); e.stopPropagation(); return; }
    // no video yet: OK presses the site's big start button (usually in the middle of the player)
    if (e.key === 'Enter' && (!document.activeElement || document.activeElement === document.body)) {
      var el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
      if (el && el.click) { el.click(); e.preventDefault(); }
    }
  }, true);

  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object') return;
    if (m.__fc === 'cmd') act(m);
    else if (m.__fc === 'key') {
      if (!handleKey(m.key, m.repeat) && m.key === 'Enter') {
        var el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
        if (el && el.click) el.click();
      }
    } else if (m.__fc === 'hasvideo') {
      childWithVideo = e.source;
      if (!toldParent && window.parent !== window) { toldParent = true; post(window.parent, { __fc: 'hasvideo' }); }
    }
  });
  document.addEventListener('play', send, true);
  document.addEventListener('pause', send, true);
  document.addEventListener('ended', send, true);
  document.addEventListener('ratechange', send, true);
  document.addEventListener('volumechange', send, true);
  setInterval(send, 1000);
  // tracks that turn up late (or a new episode in the same page): tell Film Club again
  setInterval(function () { if (mainVideo()) caps(); }, 6000);
  try { window.open = function () { return null; }; } catch (e) {}
})();
