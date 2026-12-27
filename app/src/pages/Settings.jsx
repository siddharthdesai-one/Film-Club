import React, { useEffect, useState } from 'react';
import { useSettings, setSetting, useStore, update } from '../lib/store.js';
import { sourcesInfo, refreshFromFmhy, onSourcesChange, loadSources } from '../lib/sources.js';
import { runFullCheck, checkStatus, onCheckProgress, stopCheck } from '../lib/backgroundCheck.js';
import { platformName, tvModeEnabled, setTvMode, isElectron } from '../lib/platform.js';

const LANGS = [['en', 'English'], ['hi', 'Hindi'], ['ta', 'Tamil'], ['te', 'Telugu'], ['ml', 'Malayalam'], ['kn', 'Kannada'], ['bn', 'Bengali'], ['mr', 'Marathi'], ['es', 'Spanish'], ['fr', 'French'], ['ko', 'Korean'], ['ja', 'Japanese']];

function Toggle({ label, hint, value, onChange }) {
  return (
    <label className="setting">
      <span className="setting-text"><span>{label}</span>{hint && <small>{hint}</small>}</span>
      <input type="checkbox" className="switch" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
    </label>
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

  const fmt = (d) => (d ? new Date(d).toLocaleString() : 'never');

  return (
    <div className="settings-page">
      <h1>Settings</h1>

      <section className="settings-card">
        <h2>Playback</h2>
        <Toggle label="Pick the source automatically" hint="Plays the best working source straight away. Turn off to choose a site and server every time." value={s.autoPick} onChange={(v) => setSetting('autoPick', v)} />
        <Toggle label="Prefer sources with subtitles" hint="Sources that offer subtitles are tried first." value={s.subtitles} onChange={(v) => setSetting('subtitles', v)} />
        <label className="setting">
          <span className="setting-text"><span>Subtitle language</span><small>Passed to players that support choosing it.</small></span>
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
        {!isElectron && <Toggle label="Strict pop-up blocking" hint="Browser only. Stops players from opening ad tabs, but some players refuse to load with it on." value={s.strictPopups} onChange={(v) => setSetting('strictPopups', v)} />}
      </section>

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
        <p className="settings-p">Running as: <b>{platformName()}</b></p>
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
