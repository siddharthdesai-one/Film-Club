import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useStore, currentProfile } from './lib/store.js';
import ProfileGate from './pages/ProfileGate.jsx';
import ManageProfiles from './pages/ManageProfiles.jsx';
import Browse from './pages/Browse.jsx';
import MyList from './pages/MyList.jsx';
import Search from './pages/Search.jsx';
import Player from './pages/Player.jsx';
import Settings from './pages/Settings.jsx';
import NavBar from './components/NavBar.jsx';
import DetailModal from './components/DetailModal.jsx';

function RequireProfile({ children }) {
  const profile = useStore((s) => currentProfile(s));
  if (!profile) return <Navigate to="/" replace />;
  return children;
}

function Shell({ children }) {
  const { pathname } = useLocation();
  // every screen opens at the top, on its hero
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <RequireProfile>
      <NavBar />
      <main className="page">{children}</main>
      <DetailModal />
    </RequireProfile>
  );
}

export default function App() {
  const loc = useLocation();
  return (
    <Routes location={loc}>
      <Route path="/" element={<ProfileGate />} />
      <Route path="/profiles/manage" element={<ManageProfiles />} />
      <Route path="/browse" element={<Shell><Browse mode="home" /></Shell>} />
      <Route path="/browse/tv" element={<Shell><Browse mode="series" /></Shell>} />
      <Route path="/browse/movies" element={<Shell><Browse mode="movie" /></Shell>} />
      <Route path="/latest" element={<Shell><Browse mode="latest" /></Shell>} />
      <Route path="/my-list" element={<Shell><MyList /></Shell>} />
      <Route path="/search" element={<Shell><Search /></Shell>} />
      <Route path="/settings" element={<Shell><Settings /></Shell>} />
      <Route path="/watch/:type/:id" element={<RequireProfile><Player /></RequireProfile>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
