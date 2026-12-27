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

  function send() {
    var v = mainVideo();
    if (!v) return;
    try {
      window.top.postMessage({
        __fc: 'state',
        t: v.currentTime || 0,
        d: isFinite(v.duration) ? v.duration : 0,
        paused: !!v.paused,
        ended: !!v.ended,
        tracks: tracks(v)
      }, '*');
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
