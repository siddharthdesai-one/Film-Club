// Film Club frame bridge. The desktop app and the Android TV app place this script inside every frame of
// a server's player page (embed mode). It never draws anything and never hides the site's own controls.
// It only:
//   1. turns the TV remote into the site player's controls: OK = play/pause, Left/Right = skip back/forward
//      (faster while held), Up/Down = show the site's own controls, Play/Pause keys work;
//   2. tells Film Club whether a video is there and playing (so a server that never starts can be skipped,
//      and your place can be saved);
//   3. obeys a few commands from Film Club: pause (TV going to sleep), seekTo (carry your place over).
// Messages:  frames -> Film Club  { __fc: 'hello' } once per frame, { __fc: 'state', t, d, paused, ended, buffering, bufferingFor, stalls, error }
//            Film Club -> frames  { __fc: 'cmd', a: 'toggle'|'play'|'pause'|'seek'|'seekTo'|'sub', d, t, i }
//            frame -> parent      { __fc: 'hasvideo' }  (so outer frames pass remote keys down to the video)
//            parent -> frame      { __fc: 'key', key, repeat }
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

  document.addEventListener('waiting', function () { if (!bufferingSince) bufferingSince = Date.now(); stalls++; send(); }, true);
  document.addEventListener('playing', function () { bufferingSince = 0; send(); }, true);
  document.addEventListener('canplay', function () { bufferingSince = 0; }, true);
  document.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'VIDEO') { failed = true; send(); } }, true);

  function send() {
    var v = mainVideo();
    if (!v) return;
    if (!toldParent && window.parent !== window) { toldParent = true; post(window.parent, { __fc: 'hasvideo' }); }
    // start playback by itself the first time the video shows up (a remote can't click into the site)
    if (started.indexOf(v) < 0) { started.push(v); if (v.paused) { try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} } }
    post(window.top, {
      __fc: 'state',
      t: v.currentTime || 0,
      d: isFinite(v.duration) ? v.duration : 0,
      paused: !!v.paused,
      ended: !!v.ended,
      buffering: !v.paused && (v.readyState < 3 || bufferingSince > 0),
      bufferingFor: bufferingSince ? (Date.now() - bufferingSince) / 1000 : 0,
      stalls: stalls,
      error: failed || !!v.error
    });
  }

  // wake the site's own controls the way a mouse would
  function wake(v) {
    try {
      var r = v.getBoundingClientRect();
      var ev = new MouseEvent('mousemove', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height * 0.8 });
      v.dispatchEvent(ev);
      document.dispatchEvent(ev);
    } catch (e) {}
  }

  function act(m) {
    var v = mainVideo();
    if (v) {
      try {
        if (m.a === 'toggle') { if (v.paused) v.play(); else v.pause(); }
        else if (m.a === 'play') v.play();
        else if (m.a === 'pause') v.pause();
        else if (m.a === 'seek') v.currentTime = Math.max(0, Math.min((v.duration || 1e9) - 1, v.currentTime + m.d));
        else if (m.a === 'seekTo') { if (m.t > 0 && (!v.duration || m.t < v.duration - 5)) v.currentTime = m.t; }
        else if (m.a === 'sub') {
          for (var i = 0; i < v.textTracks.length; i++) v.textTracks[i].mode = i === m.i ? 'showing' : 'disabled';
        }
      } catch (e) {}
      wake(v);
      setTimeout(send, 50);
      return;
    }
    // the real player is often one more frame down: pass the command on
    var frames = document.getElementsByTagName('iframe');
    for (var j = 0; j < frames.length; j++) post(frames[j].contentWindow, m);
  }

  // ---- the remote, inside the site's player ----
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
      post(window.top, { __fc: 'back' }); e.preventDefault(); e.stopPropagation(); return;
    }
    if (!REMOTE[e.key]) return;
    // the person is using this player: Film Club won't skip it behind their back
    if (Date.now() - lastTouch > 3000) { lastTouch = Date.now(); post(window.top, { __fc: 'touch' }); }
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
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
  setInterval(send, 1000);
  try { window.open = function () { return null; }; } catch (e) {}
})();
