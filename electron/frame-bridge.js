// Film Club frame bridge. The desktop app and the Android TV app place this script inside every frame of
// the video player, so Film Club's own controls (play/pause, skip, subtitles) can drive the site's <video>,
// and the remote never has to operate the website itself.
// Messages:  Film Club -> frames  { __fc: 'cmd', a: 'toggle'|'play'|'pause'|'seek'|'seekTo'|'sub'|'mute', d, t, i }
//            frames -> Film Club  { __fc: 'state', t, d, paused, ended, tracks: [{ i, label, lang, on }] }
// Keep this file plain ES5 and ASCII: it is embedded as a string in the Android app.
(function () {
  if (window.__fcBridge || window === window.top) return;
  window.__fcBridge = 1;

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

  function tracks(v) {
    var out = [];
    var tt = v && v.textTracks;
    if (!tt) return out;
    for (var i = 0; i < tt.length; i++) {
      var t = tt[i];
      if (t.kind === 'subtitles' || t.kind === 'captions') {
        out.push({ i: i, label: t.label || t.language || ('Track ' + (i + 1)), lang: t.language || '', on: t.mode === 'showing' });
      }
    }
    return out;
  }

  var started = [];
  var hideStyle = null;
  var HIDE_CSS = [
    'video::-webkit-media-controls{display:none!important}',
    '.jw-controls,.jw-display,.jw-controlbar,.vjs-control-bar,.vjs-big-play-button,.vjs-text-track-settings,',
    '.plyr__controls,.plyr__control--overlaid,.art-bottom,.art-controls,.art-control,.art-mask,.art-layers,',
    '.dplayer-controller,.dplayer-mask,.xgplayer-controls,.shaka-controls-container,.shaka-bottom-controls,',
    '.fp-ui,.fp-controls,.vds-controls,media-control-bar,.media-controls,.mejs__controls,.flowplayer .fp-ui',
    '{opacity:0!important;pointer-events:none!important}',
    '[data-fc-hidden]{opacity:0!important;pointer-events:none!important}',
    '*{cursor:none!important}'
  ].join('');

  // Generic players: hide overlay bars whose class mentions "control" (but never anything holding the video)
  function hideGeneric(on) {
    var els = document.querySelectorAll('[class*="control" i],[class*="Control"],[id*="control" i]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!on) { el.removeAttribute('data-fc-hidden'); continue; }
      if (el.querySelector('video') || el.tagName === 'VIDEO') continue;
      var pos = getComputedStyle(el).position;
      if (pos === 'absolute' || pos === 'fixed' || (el.parentElement && getComputedStyle(el.parentElement).position === 'absolute')) el.setAttribute('data-fc-hidden', '1');
    }
  }

  function setHide(on) {
    if (on && !hideStyle) {
      hideStyle = document.createElement('style');
      hideStyle.textContent = HIDE_CSS;
      (document.head || document.documentElement).appendChild(hideStyle);
    } else if (!on && hideStyle) {
      hideStyle.parentNode && hideStyle.parentNode.removeChild(hideStyle);
      hideStyle = null;
    }
    hideGeneric(on);
  }

  var stalls = 0;
  var bufferingSince = 0;
  document.addEventListener('waiting', function () { if (!bufferingSince) bufferingSince = Date.now(); stalls++; send(); }, true);
  document.addEventListener('playing', function () { bufferingSince = 0; send(); }, true);
  document.addEventListener('canplay', function () { bufferingSince = 0; }, true);

  function send() {
    var v = mainVideo();
    if (!v) return;
    // start playback by itself the first time a video shows up (TV remotes can't click into the site)
    if (started.indexOf(v) < 0) { started.push(v); if (v.paused) { try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} } }
    if (hideStyle) hideGeneric(true);
    try {
      window.top.postMessage({
        __fc: 'state',
        t: v.currentTime || 0,
        d: isFinite(v.duration) ? v.duration : 0,
        paused: !!v.paused,
        ended: !!v.ended,
        buffering: !v.paused && (v.readyState < 3 || bufferingSince > 0),
        bufferingFor: bufferingSince ? (Date.now() - bufferingSince) / 1000 : 0,
        stalls: stalls,
        tracks: tracks(v)
      }, '*');
    } catch (e) {}
  }

  function act(m) {
    if (m.a === 'ui') setHide(!!m.hide);
    var v = mainVideo();
    if (v) {
      try {
        if (m.a === 'toggle') { if (v.paused) v.play(); else v.pause(); }
        else if (m.a === 'play') v.play();
        else if (m.a === 'pause') v.pause();
        else if (m.a === 'seek') v.currentTime = Math.max(0, Math.min((v.duration || 1e9) - 1, v.currentTime + m.d));
        else if (m.a === 'seekTo') v.currentTime = m.t;
        else if (m.a === 'mute') v.muted = !v.muted;
        else if (m.a === 'sub') {
          for (var i = 0; i < v.textTracks.length; i++) v.textTracks[i].mode = i === m.i ? 'showing' : 'disabled';
        }
      } catch (e) {}
      setTimeout(send, 50);
    }
    // the real player is often one more frame down: pass the command on
    var frames = document.getElementsByTagName('iframe');
    for (var j = 0; j < frames.length; j++) {
      try { frames[j].contentWindow.postMessage(m, '*'); } catch (e) {}
    }
  }

  window.addEventListener('message', function (e) {
    var m = e.data;
    if (m && m.__fc === 'cmd') act(m);
  });
  document.addEventListener('play', send, true);
  document.addEventListener('pause', send, true);
  document.addEventListener('ended', send, true);
  setInterval(send, 1000);
  try { window.open = function () { return null; }; } catch (e) {}
})();
