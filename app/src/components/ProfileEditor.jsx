import React, { useState } from 'react';
import { AVATARS, createProfile, editProfile, deleteProfile } from '../lib/store.js';
import Avatar from './Avatar.jsx';

export default function ProfileEditor({ profile, first = false, onDone, onCancel }) {
  const [name, setName] = useState(profile?.name || '');
  const [avatar, setAvatar] = useState(profile?.avatar ?? Math.floor(Math.random() * AVATARS.length));
  const [kids, setKids] = useState(profile?.kids || false);

  const save = () => {
    if (!name.trim()) return;
    if (profile) { editProfile(profile.id, { name: name.trim(), avatar, kids }); onDone?.(profile.id); }
    else onDone?.(createProfile({ name, avatar, kids }));
  };

  return (
    <div className="editor" data-nav-layer>
      <h1 className="editor-title">{profile ? 'Edit Profile' : first ? 'Create your profile' : 'Add Profile'}</h1>
      <p className="editor-sub">{first ? 'Profiles keep each person’s list, history and settings separate. They live only on this device.' : 'Add a profile for another person watching Film Club.'}</p>
      <div className="editor-body">
        <Avatar index={avatar} size={128} />
        <div className="editor-fields">
          <input
            className="input"
            value={name}
            maxLength={20}
            placeholder="Name"
            autoFocus
            data-autofocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            aria-label="Profile name"
          />
          <div className="avatar-picker" data-row role="radiogroup" aria-label="Choose an icon">
            {AVATARS.map((_, i) => (
              <button key={i} role="radio" aria-checked={avatar === i} className={`avatar-choice ${avatar === i ? 'on' : ''}`} onClick={() => setAvatar(i)}>
                <Avatar index={i} size={48} />
              </button>
            ))}
          </div>
          <label className="check">
            <input type="checkbox" checked={kids} onChange={(e) => setKids(e.target.checked)} />
            <span>Kids profile</span>
            <small>Only family and animated titles</small>
          </label>
        </div>
      </div>
      <div className="editor-actions">
        <button className="btn-white" onClick={save} disabled={!name.trim()}>{profile ? 'Save' : 'Continue'}</button>
        {onCancel && <button className="btn-outline" onClick={onCancel}>Cancel</button>}
        {profile && <button className="btn-outline" onClick={() => { deleteProfile(profile.id); onDone?.(null); }}>Delete Profile</button>}
      </div>
    </div>
  );
}
