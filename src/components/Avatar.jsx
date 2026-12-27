import React from 'react';
import { AVATARS } from '../lib/store.js';

export default function Avatar({ index = 0, size = 32, kids = false, className = '' }) {
  const a = AVATARS[(index || 0) % AVATARS.length];
  return (
    <span className={`avatar ${className}`} style={{ background: a.bg, width: size, height: size, fontSize: size * 0.5 }} aria-hidden="true">
      {a.face}
      {kids && <span className="avatar-kids">KIDS</span>}
    </span>
  );
}

/** Film Club wordmark: a small film-reel mark and the name in a cinematic serif. */
export function Logo({ small = false, markOnly = false }) {
  return (
    <span className={`logo ${small ? 'logo-small' : ''}`}>
      <svg className="logo-mark" viewBox="0 0 40 40" aria-hidden="true">
        <defs>
          <linearGradient id="fcg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd98a" /><stop offset="1" stopColor="#e0902f" /></linearGradient>
        </defs>
        <circle cx="20" cy="20" r="18" fill="url(#fcg)" />
        <circle cx="20" cy="20" r="4" fill="#0b0c0e" />
        {[0, 72, 144, 216, 288].map((a) => (
          <circle key={a} cx={20 + 10 * Math.sin((a * Math.PI) / 180)} cy={20 - 10 * Math.cos((a * Math.PI) / 180)} r="3.6" fill="#0b0c0e" />
        ))}
      </svg>
      {!markOnly && <span className="logo-text">Film Club</span>}
    </span>
  );
}

/** Small footer for the profile screens. */
export function GateFooter() {
  return (
    <footer className="gate-foot">
      Profiles, lists and watch history stay on this device. Film Club hosts no video; titles play from sites listed on fmhy.net/video.
    </footer>
  );
}
