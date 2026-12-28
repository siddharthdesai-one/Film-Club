import React from 'react';

const S = ({ children, size = 22, fill = 'none', sw = 1.8 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill={fill} stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const IconHome = (p) => <S {...p}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></S>;
export const IconSearch = (p) => <S {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></S>;
export const IconFilm = (p) => <S {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 3v18M17 3v18M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4" /></S>;
export const IconTv = (p) => <S {...p}><rect x="2.5" y="6" width="19" height="13" rx="2" /><path d="m8 2.5 4 3.5 4-3.5" /></S>;
export const IconSpark = (p) => <S {...p}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8" /></S>;
export const IconList = (p) => <S {...p}><path d="M12 5v14M5 12h14" /></S>;
export const IconBookmark = (p) => <S {...p}><path d="M6 3h12v18l-6-4-6 4z" /></S>;
export const IconGear = (p) => <S {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></S>;
export const IconPlay = (p) => <S {...p} fill="currentColor" sw={0}><path d="M7 4.5v15l12.5-7.5z" /></S>;
export const IconPlus = (p) => <S {...p} sw={2.2}><path d="M12 5v14M5 12h14" /></S>;
export const IconCheck = (p) => <S {...p} sw={2.2}><path d="m5 12.5 4.5 4.5L19 7.5" /></S>;
export const IconInfo = (p) => <S {...p}><circle cx="12" cy="12" r="9.5" /><path d="M12 11v6M12 7.5v.01" /></S>;
export const IconLeft = (p) => <S {...p} sw={2.2}><path d="m15 5-7 7 7 7" /></S>;
export const IconRight = (p) => <S {...p} sw={2.2}><path d="m9 5 7 7-7 7" /></S>;
export const IconThumb = (p) => <S {...p}><path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 2.5 2.3L13 9h5.5a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 17.1 20H7" /></S>;
export const IconX = (p) => <S {...p} sw={2.2}><path d="M6 6l12 12M18 6 6 18" /></S>;
export const IconPause = (p) => <S {...p} fill="currentColor" sw={0}><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" /></S>;
export const IconBack10 = (p) => <S {...p}><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" /><text x="12" y="15.5" fontSize="7" textAnchor="middle" fill="currentColor" stroke="none" fontWeight="700">10</text></S>;
export const IconFwd10 = (p) => <S {...p}><path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4h-4" /><text x="12" y="15.5" fontSize="7" textAnchor="middle" fill="currentColor" stroke="none" fontWeight="700">10</text></S>;
export const IconSubs = (p) => <S {...p}><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="M7 13.5h4M13 13.5h4M7 10h10" /></S>;
export const IconLayers = (p) => <S {...p}><path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5" /></S>;
export const IconNext = (p) => <S {...p} fill="currentColor" sw={0}><path d="M5 5v14l10-7zM16 5h3v14h-3z" /></S>;
export const IconMenu =(p) => <S {...p}><path d="M4 7h16M4 12h16M4 17h16" /></S>;

export function Stars({ rating }) {
  const r = Number(rating);
  if (!r) return null;
  const five = r / 2;
  return (
    <span className="stars" aria-label={`IMDb ${r.toFixed(1)} out of 10`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, five - i));
        return (
          <span key={i} className="star">
            <span className="star-bg">★</span>
            <span className="star-fg" style={{ width: `${fill * 100}%` }}>★</span>
          </span>
        );
      })}
    </span>
  );
}
export const IconMic = (p) => <S {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></S>;
export const IconBackspace = (p) => <S {...p}><path d="M21 5H9l-6 7 6 7h12z" /><path d="m12 9 6 6M18 9l-6 6" /></S>;
