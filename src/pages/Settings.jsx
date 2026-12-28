import React, { useEffect, useState } from 'react';
import { useSettings, setSetting, useStore, update, setServerPref, setServerOrder, resetServerPrefs } from '../lib/store.js';
import { sourcesInfo, refreshFromFmhy, onSourcesChange, loadSources, testServer, isResting, REST_AFTER_FAILS } from '../lib/sources.js';
import { SERVERS } from '../data/registry.js';
import { runFullCheck, checkStatus, onCheckProgress, stopCheck } from '../lib/backgroundCheck.js';
import { platformName, tvModeEnabled, setTvMode, isElectron, platformId } from '../lib/platform.js';
import { subStyle, SUB_BACKGROUNDS, SUB_POSITIONS } from '../lib/subtitles.js';

const LANGS = [['en', 'English'], ['hi', 'Hindi'], ['ta', 'Tamil'], ['te', 'Telugu'], ['ml', 'Malayalam'], ['kn', 'Kannada'], ['bn', 'Bengali'], ['mr', 'Marathi'], ['es', 'Spanish'], ['fr', 'French'], ['ko', 'Korean'], ['ja', 'Japanese']];

function Toggle({ label, hint, value, onChange }) {
  return (
    <label className="setting">
      <span className="setting-text"><span>{label}</span>{hint && <small>{hint}</small>}</span>
      <input type="checkbox" className="switch" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

// a row of choices that works the same with a remote, a keyboard and a mouse
function Choice({ label, value, options, onChange }) {
  return (
    <div className="setting">
      <span className="setting-text"><span>{label}</span></span>
      <span className="choice" role="radiogroup" aria-label={label}>
        {options.map(([v, l]) => (
          <button key={v} role="radio" aria-checked={value === v} className={`pill-btn small ${value === v ? 'white' : 'glass'}`} onClick={() => onChange(v)}>{l}</button>
        ))}
      </span>
    </div>
  );
}

export default function Settings() {
  const s = useSettings();
  const tvForced = useStore((st) => st.device.tvMode);
  const [info, setInfo] = useState(sourcesInfo());
  const [busy, setBusy] = useState('');
  const [check, setCheck] = useState(checkStatus());

  useEffect(() => { loadSources().then(() => setInfo(sourcesInfo())); return onSourcesChange(() => setInfo(sourcesInfo())); }, []);

  const refresh = async () => {
    setBusy('Reading fmhy.net/video…');
    const ok = await refreshFromFmhy(true);
    setInfo(sourcesInfo());
    setBusy(ok ? 'Source list updated from FMHY.' : 'Couldn’t reach FMHY right now. Using the saved list.');
  };

  useEffect(() => onCheckProgress(setCheck), []);
  const checkAll = () => runFullCheck();

  const chrome = Number((navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1]) || null;
  const fmt = (d) => (d ? new Date(d).toLocaleString() : 'never');

  return (
    <div className="settings-page">
      <h1>Settings</h1>

      <section className="settings-card">
        <h2>Playback</h2>
        <Toggle label="Switch servers automatically" hint="If a server doesn’t start or keeps buffering, Film Club moves on to the next one by itself. Turn off to stay on the server you picked." value={s.autoPick} onChange={(v) => setSetting('autoPick', v)} />
        <Toggle label="Subtitles on" hint="Turns subtitles on by themselves in your language, and tries servers that have them first. Film Club remembers what you pick in the player." value={s.subtitles} onChange={(v) => setSetting('subtitles', v)} />
        <label className="setting">
          <span className="setting-text"><span>Subtitle language</span><small>Picked by itself when a video has it.</small></span>
          <select className="season-select" value={s.subtitleLang} onChange={(e) => setSetting('subtitleLang', e.target.value)}>
            {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="setting">
          <span className="setting-text"><span>Preferred quality</span></span>
          <select className="season-select" value={s.preferQuality} onChange={(e) => setSetting('preferQuality', e.target.value)}>
            <option value="4K">4K when available</option>
            <option value="1080p">1080p is fine</option>
          </select>
        </label>
        <Toggle label="Play the next episode automatically" value={s.autoNext} onChange={(v) => setSetting('autoNext', v)} />
        <Toggle label="Film Club controls on server players" hint="When a server’s player lets its own controls be hidden, Film Club’s controls (seek bar, subtitles, speed and more) work its video instead. Turn off to always use the server’s own controls." value={s.appControls !== false} onChange={(v) => setSetting('appControls', v)} />
        {!isElectron && !tvModeEnabled() && <Toggle label="Strict pop-up blocking" hint="Browser only. Stops players from opening ad tabs, but some players refuse to load with it on." value={s.strictPopups} onChange={(v) => setSetting('strictPopups', v)} />}
      </section>

      <section className="settings-card">
        <h2>Subtitles</h2>
        <p className="settings-note">How Film Club shows subtitles (in its own player, and on server players it controls).</p>
        <Choice label="Text size" value={subStyle(s).size} options={[['small', 'Small'], ['medium', 'Medium'], ['large', 'Large'], ['xl', 'Extra large']]} onChange={(v) => setSetting('subSize', v)} />
        <Choice label="Background" value={subStyle(s).bg} options={Object.entries(SUB_BACKGROUNDS)} onChange={(v) => setSetting('subBg', v)} />
        <Choice label="Position" value={subStyle(s).pos} options={Object.entries(SUB_POSITIONS)} onChange={(v) => setSetting('subPos', v)} />
        <div className="setting">
          <span className="setting-text"><span>Timing</span><small>Move subtitles earlier or later in 0.25-second steps, if they don’t match the voices.</small></span>
          <span className="sub-timing">
            <button className="pill-btn glass small" onClick={() => setSetting('subOffset', subStyle(s).offset - 0.25)} aria-label="Subtitles 0.25 seconds earlier">− 0.25 s</button>
            <span className="sub-offset">{subStyle(s).offset === 0 ? 'In sync' : `${subStyle(s).offset > 0 ? '+' : ''}${subStyle(s).offset.toFixed(2)} s`}</span>
            <button className="pill-btn glass small" onClick={() => setSetting('subOffset', subStyle(s).offset + 0.25)} aria-label="Subtitles 0.25 seconds later">+ 0.25 s</button>
          </span>
        </div>
        <div className="sub-preview" aria-hidden="true">
          <div className={`fc-subs size-${subStyle(s).size} bg-${subStyle(s).bg} pos-bottom`}><span>This is how subtitles will look.</span></div>
        </div>
      </section>

      <ServersCard />

      <section className="settings-card">
        <h2>Sources from fmhy.net/video</h2>
        <p className="settings-p">
          {info.count} streaming sites · list from {fmt(info.updatedAt)} ({info.from === 'live' ? 'downloaded from FMHY on this device' : 'shipped with the app'}).
          Film Club re-reads FMHY by itself twice a day.
        </p>
        <div className="settings-actions">
          <button className="btn-white small" onClick={refresh}>Update from FMHY now</button>
          {check.running ? <button className="btn-grey small" onClick={stopCheck}>Stop checking</button> : <button className="btn-grey small" onClick={checkAll}>Check all sources now</button>}
          <button className="btn-grey small" onClick={() => update((st) => { st.device.sourceStats = {}; st.device.reach = {}; })}>Forget source history</button>
        </div>
        {busy && <p className="settings-status">{busy}</p>}
        <p className="settings-p">
          <b>Daily check:</b> about once a day, while Film Club is open and nobody is using it, it quietly re-tests every source on your own internet a few at a time,
          and stops the moment you press a button or start watching.{' '}
          {check.finishedAt
            ? <>Last finished {fmt(check.finishedAt)}: <b>{check.lastOk} of {check.lastTotal}</b> sources work on this network.</>
            : <>It hasn’t finished a full check on this device yet.</>}
        </p>
        {check.cursor != null && check.total > 0 && (
          <>
            <div className="check-bar"><span style={{ width: `${Math.round((check.cursor / check.total) * 100)}%` }} /></div>
            <p className="settings-status">{check.running ? 'Checking' : 'Paused at'} {check.cursor} of {check.total} · {check.ok} working so far{check.running ? '' : ' (continues next time Film Club is idle)'}</p>
          </>
        )}
        {info.seedNetwork && <p className="settings-p small">Starting data: tested on {info.seedNetwork}. Your own network’s results replace it.</p>}
      </section>

      <section className="settings-card">
        <h2>This device</h2>
        <p className="settings-p">Running as: <b>{platformName()}</b>{chrome ? ` · web engine ${chrome}` : ''}</p>
        {chrome && chrome < 84 && (
          <p className="settings-p">
            This TV’s Android System WebView is old (version {chrome}), so Film Club may look slightly off and feel slower.
            Update “Android System WebView” in the TV’s Play Store (or Settings › Apps) for the smoothest result.
          </p>
        )}
        <label className="setting">
          <span className="setting-text"><span>TV layout</span><small>Bigger text and remote-control navigation. Auto turns it on for Android TV, Fire TV and smart TVs.</small></span>
          <select className="season-select" value={tvForced == null ? 'auto' : tvForced ? 'on' : 'off'} onChange={(e) => { setTvMode(e.target.value === 'auto' ? null : e.target.value === 'on'); }}>
            <option value="auto">Auto ({tvModeEnabled() ? 'on' : 'off'})</option>
            <option value="on">On</option>
            <option value="off">Off</option>
          </select>
        </label>
      </section>

      <section className="settings-card">
        <h2>About</h2>
        <p className="settings-p">Film Club doesn’t host any videos. It opens titles on third-party websites listed on fmhy.net/video, so what’s available, the quality and any ads are up to those sites. Profiles, My List and history stay on this device only.</p>
      </section>
    </div>
  );
}

/**
 * Settings > Servers: the order Film Club tries the video servers in, each one's on/off switch, and a quick
 * availability test (one small request, not the video). The defaults come from src/data/servers.json.
 */
function ServersCard() {
  const prefs = useStore((st) => st.device.serverPrefs) || {};
  const stats = useStore((st) => st.device.sourceStats);
  const lastGood = useStore((st) => st.device.lastGood) || {};
  const modes = useStore((st) => st.device.playModes?.[platformId()]) || {};
  const [tests, setTests] = useState({});
  const ordered = SERVERS
    .map((x, i) => ({ ...x, i }))
    .sort((a, b) => (prefs[a.id]?.order ?? a.i) - (prefs[b.id]?.order ?? b.i) || (a.priority ?? 50) - (b.priority ?? 50));
  const moveBy = (idx, d) => {
    const ids = ordered.map((x) => x.id);
    const j = idx + d;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    setServerOrder(ids);
    // keep the selection on the same button of the server that moved
    setTimeout(() => document.querySelector(`[data-nav-id="srv-${ids[j]}-${d < 0 ? 'up' : 'down'}"]`)?.focus({ preventScroll: true }), 0);
  };
  const test = async (srv) => {
    setTests((t) => ({ ...t, [srv.id]: 'Testing…' }));
    const res = await Promise.all(srv.urls.map((u) => testServer(new URL(u).origin)));
    const ok = res.filter((r) => r.ok);
    setTests((t) => ({ ...t, [srv.id]: ok.length ? `Answers · ${Math.min(...ok.map((r) => r.ms))} ms` : 'Not answering on this network' }));
  };
  const testAll = () => ordered.forEach((x) => test(x));
  return (
    <section className="settings-card">
      <h2>Servers</h2>
      <p className="settings-p">
        Film Club tries these from the top. A server that fails {REST_AFTER_FAILS} times in a row rests for a few hours (it moves to the back).
        Each one is tested with a single small request, never by playing a video.
      </p>
      <div className="settings-actions">
        <button className="btn-grey small" onClick={testAll}>Test all</button>
        <button className="btn-grey small" onClick={() => { resetServerPrefs(); setTests({}); }}>Reset order</button>
      </div>
      <ol className="server-rows">
        {ordered.map((srv, idx) => {
          const on = prefs[srv.id]?.enabled ?? srv.enabled !== false;
          const keys = srv.urls.map((u) => `direct:${srv.id}:${new URL(u).hostname}`);
          const st = keys.map((k) => stats[k]).filter(Boolean);
          const ok = st.reduce((a, x) => a + (x.ok || 0), 0);
          const fail = st.reduce((a, x) => a + (x.fail || 0), 0);
          const resting = keys.some(isResting);
          const startup = st.find((x) => x.startup != null)?.startup;
          return (
            <li key={srv.id} className={`server-row ${on ? '' : 'off'}`}>
              <span className="server-pos">{idx + 1}</span>
              <span className="server-info">
                <b>{srv.name}</b>
                <small>
                  {srv.mode === 'app' ? 'Film Club player' : modes[srv.id]?.mode === 'b' ? `Film Club controls${modes[srv.id].seek === false ? ' (can’t skip)' : ''}` : modes[srv.id]?.mode === 'c' ? 'Server’s own controls' : 'Server’s own player'}{srv.quality ? ` · ${srv.quality}` : ''}{srv.subtitles ? ' · subtitles' : ''}
                  {ok + fail > 0 ? ` · worked ${ok} of ${ok + fail} times` : ''}{startup != null ? ` · starts in ~${Math.round(startup)} s` : ''}
                  {resting ? ' · resting' : ''}{lastGood[srv.id] ? ' · last worked here' : ''}
                  {tests[srv.id] ? ` · ${tests[srv.id]}` : ''}
                </small>
              </span>
              <span className="server-btns">
                <button className="btn-grey small" data-nav-id={`srv-${srv.id}-up`} disabled={idx === 0} onClick={() => moveBy(idx, -1)} aria-label={`Move ${srv.name} up`}>▲</button>
                <button className="btn-grey small" data-nav-id={`srv-${srv.id}-down`} disabled={idx === ordered.length - 1} onClick={() => moveBy(idx, 1)} aria-label={`Move ${srv.name} down`}>▼</button>
                <button className={`btn-grey small ${on ? 'on' : ''}`} onClick={() => setServerPref(srv.id, { enabled: !on })} aria-pressed={on}>{on ? 'On' : 'Off'}</button>
                <button className="btn-grey small" onClick={() => test(srv)}>Test</button>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
