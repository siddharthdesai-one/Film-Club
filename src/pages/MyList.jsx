import React from 'react';
import { useProfileData } from '../lib/store.js';
import TitleCard from '../components/TitleCard.jsx';

export default function MyList() {
  const data = useProfileData();
  const list = data?.myList || [];
  return (
    <div className="grid-page">
      <h1 className="grid-title">My List</h1>
      {list.length === 0
        ? <p className="grid-empty">You haven’t added anything yet. Press + on any title to save it here.</p>
        : <div className="grid">{list.map((m) => <TitleCard key={m.id} m={m} />)}</div>}
    </div>
  );
}
