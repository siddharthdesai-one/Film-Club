import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useStore, currentProfile } from './lib/store.js';
import ProfileGate from './pages/ProfileGate.jsx';
import ManageProfiles from './pages/ManageProfiles.jsx';
import Browse from './pages/Browse.jsx';
import MyList from './pages/MyList.jsx';
import Search from './pages/Search.jsx';
import Player from './pages/Player.jsx';
import Settings from './pages/Settings.jsx';
import NavBar from './components/NavBar.jsx';
import { pushBack, restoreFocus, focusContentStart, screenBack } from './lib/spatialNav.js';
import { tvModeEnabled } from './lib/platform.js';
import DetailModal from './components/DetailModal.jsx';

function RequireProfile({ children }) {
  const profile = useStore((s) => currentProfile(s));
  if (!profile) return <Navigate to="/" replace />;
  return children;
}

function Shell({ children }) {
  const { pathname } = useLocation();
  const navType = useNavigationType();
  const nav = useNavigate();
  const tv = tvModeEnabled();
  // A new screen opens at the top on its hero (on TV with the selection on its main button).
  // Coming back to a screen (Back) puts you exactly where you were, like Netflix.
  useEffect(() => {
    if (tv && navType === 'POP' && restoreFocus()) return;
    window.scrollTo(0, 0);
    focusContentStart();
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  // TV Back on a main screen: to the top, then the menu, then Home, then out of the app
  useEffect(() => {
    if (!tv) return undefined;
    return pushBack(() => screenBack(pathname === '/browse', () => nav('/browse')), true);
  }, [pathname, tv, nav]);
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
