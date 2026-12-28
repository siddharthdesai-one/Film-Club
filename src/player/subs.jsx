import React, { useCallback, useEffect, useRef, useState } from 'react';
import { setSetting } from '../lib/store.js';
import { cuesAt, langOf, pickTrack, subStyle, loadSubtitleUrl, loadSubtitleFile, LANGUAGE_NAMES } from '../lib/subtitles.js';

/*
 * Subtitles in Film Club's player (modes A and B). There is only ever one subtitle layer: Film Club draws the
 * lines itself (so size, background, position and timing from Settings apply), and the site's own captions are
 * switched off. The one exception is a player that only lets its own captions be switched (JW Player without
 * text tracks): then the site draws them and Film Club draws nothing.
 *
 * stream: { tracks: [{id,label,lang,via}], cues(id) -> [{start,end,text}] | null, apply(id|null) }
 */
export function useSubs(settings, stream, resetKey) {
  const [added, setAdded] = useState([]);
  const [current, setCurrent] = useState(null);
  const autoDone = useRef(false);
  const userChose = useRef(false);
  const lastOn = useRef(null);
  const streamRef = useRef(stream);
  streamRef.current = stream;

  useEffect(() => { autoDone.current = false; userChose.current = false; setCurrent(null); }, [resetKey]);

  const list = [...stream.tracks, ...added];
  const byId = (id) => list.find((t) => t.id === id);

  const select = useCallback((id, { remember = true } = {}) => {
    const s = streamRef.current;
    const isStream = id && s.tracks.some((t) => t.id === id);
    s.apply(isStream ? id : null); // a file of your own: the site's captions go off
    setCurrent(id || null);
    if (id) lastOn.current = id;
    if (remember) {
      userChose.current = true;
      setSetting('subtitles', !!id);
      const t = id && [...s.tracks, ...added].find((x) => x.id === id);
      const lang = t && langOf(t);
      if (lang) setSetting('subtitleLang', lang);
    }
  }, [added]);

  // the profile's language, picked by itself once the tracks are known (also when they turn up late)
  const trackSig = stream.tracks.map((t) => t.id + t.label).join('|');
  useEffect(() => {
    if (autoDone.current || userChose.current || !settings.subtitles || !stream.tracks.length) return;
    const pick = pickTrack(stream.tracks, settings.subtitleLang);
    if (pick) { autoDone.current = true; select(pick.id, { remember: false }); }
  }, [trackSig, settings.subtitles, settings.subtitleLang]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = (cues, label) => {
    const id = `file${Date.now()}`;
    const t = { id, label, lang: '', via: 'file', cues };
    setAdded((a) => [...a, t]);
    streamRef.current.apply(null);
    setCurrent(id);
    userChose.current = true;
    lastOn.current = id;
    return t;
  };

  const cur = current ? byId(current) : null;
  const style = subStyle(settings);
  return {
    list,
    current,
    currentTrack: cur,
    siteDrawn: cur?.via === 'site',
    style,
    select,
    best: () => (lastOn.current && byId(lastOn.current)) || pickTrack(list, settings.subtitleLang) || list[0] || null,
    getCues: () => {
      if (!cur) return null;
      if (cur.via === 'file') return cur.cues;
      if (cur.via === 'site') return null;
      return streamRef.current.cues(cur.id);
    },
    offset: style.offset,
    setOffset: (v) => setSetting('subOffset', Math.round(v * 4) / 4),
    addUrl: async (url) => add(await loadSubtitleUrl(url), shortName(url)),
    addFile: async (file) => add(await loadSubtitleFile(file), file.name.replace(/\.(srt|vtt)$/i, '') || 'Your subtitles'),
  };
}

function shortName(url) {
  try { const p = new URL(url).pathname.split('/').pop(); return decodeURIComponent(p).replace(/\.(srt|vtt)$/i, '') || 'Subtitles from a link'; } catch { return 'Subtitles from a link'; }
}

/** The one subtitle layer. Moves up while the controls show, so lines never sit under them. */
export function SubtitleLayer({ subs, now, raised }) {
  const [lines, setLines] = useState('');
  const ref = useRef({ subs, now });
  ref.current = { subs, now };
  useEffect(() => {
    const tick = () => {
      const { subs: s, now: n } = ref.current;
      const cues = s.getCues();
      const text = cues ? cuesAt(cues, n() - s.offset).map((c) => c.text).join('\n') : '';
      setLines((old) => (old === text ? old : text));
    };
    tick();
    const t = setInterval(tick, 120);
    return () => clearInterval(t);
  }, []);
  if (!lines) return null;
  const st = subs.style;
  return (
    <div className={`fc-subs size-${st.size} bg-${st.bg} pos-${st.pos} ${raised ? 'raised' : ''}`} aria-live="off">
      {lines.split('\n').map((l, i) => <span key={i}>{l}</span>)}
    </div>
  );
}

/** Subtitles menu: Off, the video's tracks, your own file (link, or a file from the computer / USB), timing. */
export function SubtitleMenu({ subs, tv, onDone, say }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileIn = useRef(null);
  const pick = (id) => { subs.select(id); onDone(); };
  const run = (p) => {
    setBusy(true); setErr('');
    p.then((t) => { say(`Subtitles added: ${t.label}`); onDone(); }, (e) => setErr(e.message)).finally(() => setBusy(false));
  };
  return (
    <>
      <button className={`src-server ${!subs.current ? 'on' : ''}`} data-autofocus={!subs.current || undefined} onClick={() => pick(null)}><span className="src-server-name">Off</span></button>
      {subs.list.map((t) => {
        const lang = LANGUAGE_NAMES[langOf(t)];
        return (
          <button key={t.id} className={`src-server ${subs.current === t.id ? 'on' : ''}`} data-autofocus={subs.current === t.id || undefined} onClick={() => pick(t.id)}>
            <span className="src-server-name">{t.label}</span>
            <span className="src-server-meta">{[lang && lang !== t.label ? lang : '', t.via === 'file' ? 'your file' : t.via === 'site' ? 'shown by the server’s player (style settings don’t apply)' : ''].filter(Boolean).join(' · ') || ' '}</span>
          </button>
        );
      })}
      {subs.list.length === 0 && <p className="sources-note">This video has no subtitles of its own. Add a .srt or .vtt file below, or change server.</p>}

      <h3 className="sub-h">Timing</h3>
      <div className="sub-timing">
        <button className="pill-btn glass small" onClick={() => subs.setOffset(subs.offset - 0.25)} aria-label="Show subtitles 0.25 seconds earlier">− 0.25 s</button>
        <span className="sub-offset" aria-live="polite">{subs.offset === 0 ? 'In sync' : `${subs.offset > 0 ? '+' : ''}${subs.offset.toFixed(2)} s`}</span>
        <button className="pill-btn glass small" onClick={() => subs.setOffset(subs.offset + 0.25)} aria-label="Show subtitles 0.25 seconds later">+ 0.25 s</button>
        {subs.offset !== 0 && <button className="pill-btn glass small" onClick={() => subs.setOffset(0)}>Reset</button>}
      </div>
      {subs.siteDrawn && <p className="sources-note">Timing and style don’t apply to subtitles the server’s player shows itself.</p>}

      <h3 className="sub-h">Add your own subtitles</h3>
      <form className="sub-add" onSubmit={(e) => { e.preventDefault(); if (url.trim()) run(subs.addUrl(url)); }}>
        <input type="url" inputMode="url" placeholder="Link to a .srt or .vtt file" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Link to a subtitle file" />
        <button className="pill-btn white small" type="submit" disabled={busy || !url.trim()}>Add</button>
      </form>
      <button className="src-server" onClick={() => fileIn.current?.click()}>
        <span className="src-server-name">{tv ? 'From a USB drive or storage…' : 'Choose a file…'}</span>
        <span className="src-server-meta">{tv ? '.srt or .vtt' : '.srt or .vtt · or drag a file onto the player'}</span>
      </button>
      <input ref={fileIn} type="file" accept={tv ? undefined : '.srt,.vtt,text/vtt,application/x-subrip'} hidden tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run(subs.addFile(f)); }} />
      {err && <p className="sources-note sub-err" role="alert">{err}</p>}
      <p className="sources-note">Text size, background and position: Settings › Subtitles.</p>
    </>
  );
}
