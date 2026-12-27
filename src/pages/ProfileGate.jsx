import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore, selectProfile } from '../lib/store.js';
import Avatar, { Logo, GateFooter } from '../components/Avatar.jsx';
import ProfileEditor from '../components/ProfileEditor.jsx';

export default function ProfileGate() {
  const profiles = useStore((s) => s.profiles);
  const nav = useNavigate();
  const [adding, setAdding] = useState(false);

  if (adding || profiles.length === 0) {
    return (
      <div className="gate">
        <header className="gate-top"><Logo /></header>
        <main className="gate-main">
          <ProfileEditor
          first={profiles.length === 0}
          onDone={(id) => { setAdding(false); if (id) { selectProfile(id); nav('/browse'); } }}
          onCancel={profiles.length ? () => setAdding(false) : null}
        />
        </main>
        <GateFooter />
      </div>
    );
  }

  return (
    <div className="gate" data-nav-layer>
      <header className="gate-top"><Logo /></header>
      <main className="gate-center">
        <h1 className="gate-title">Who's watching?</h1>
        <ul className="profile-grid">
          {profiles.map((p, i) => (
            <li key={p.id}>
              <button className="profile-tile" data-autofocus={i === 0 || undefined} onClick={() => { selectProfile(p.id); nav('/browse'); }}>
                <Avatar index={p.avatar} size={144} kids={p.kids} className="profile-tile-img" />
                <span className="profile-tile-name">{p.name}</span>
              </button>
            </li>
          ))}
          {profiles.length < 5 && (
            <li>
              <button className="profile-tile" onClick={() => setAdding(true)}>
                <span className="avatar profile-tile-img profile-add" style={{ width: 144, height: 144 }}>+</span>
                <span className="profile-tile-name">Add Profile</span>
              </button>
            </li>
          )}
        </ul>
        <button className="btn-outline" onClick={() => nav('/profiles/manage')}>Manage Profiles</button>
      </main>
      <GateFooter />
    </div>
  );
}
