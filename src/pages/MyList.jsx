import React from 'react';
import { Link } from 'react-router-dom';
import { useProfileData } from '../lib/store.js';
import TitleGrid from '../components/TitleGrid.jsx';

export default function MyList() {
  const data = useProfileData();
  const list = data?.myList || [];
  return (
    <div className="grid-page">
      <h1 className="grid-title">My List</h1>
      {list.length === 0
        ? (
          <>
            <p className="grid-empty">You haven’t added anything yet. Open any title and press + to save it here.</p>
            <Link className="btn-white" to="/browse" data-autofocus style={{ marginTop: 18 }}>Find something to watch</Link>
          </>
        )
        : <TitleGrid items={list} navKey="mylist" />}
    </div>
  );
}
