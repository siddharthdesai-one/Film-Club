import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store.js';
import Avatar, { Logo, GateFooter } from '../components/Avatar.jsx';
import ProfileEditor from '../components/ProfileEditor.jsx';

export default function ManageProfiles() {
  const profiles = useStore((s) => s.profiles);
  const nav = useNavigate();
  const [editing, setEditing] = useState(null);

  if (editing) {
    return (
      <div className="gate">
        <header className="gate-top"><Logo /></header>
        <main className="gate-main">
          <ProfileEditor profile={editing} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />
        </main>
        <GateFooter />
      </div>
    );
  }
  return (
    <div className="gate" data-nav-layer>
      <header className="gate-top"><Logo /></header>
      <main className="gate-center">
        <h1 className="gate-title">Manage Profiles</h1>
        <ul className="profile-grid">
          {profiles.map((p, i) => (
            <li key={p.id}>
              <button className="profile-tile editing" data-autofocus={i === 0 || undefined} onClick={() => setEditing(p)}>
                <span className="profile-edit-wrap">
                  <Avatar index={p.avatar} size={144} kids={p.kids} className="profile-tile-img" />
                  <span className="profile-edit-icon" aria-hidden="true">✎</span>
                </span>
                <span className="profile-tile-name">{p.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <button className="btn-white" onClick={() => nav('/')}>Done</button>
      </main>
      <GateFooter />
    </div>
  );
}
