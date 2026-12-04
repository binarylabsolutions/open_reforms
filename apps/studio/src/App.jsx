import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import { Home } from './pages/Home.jsx';
import { Login } from './pages/Login.jsx';
import { Reform } from './pages/Reform.jsx';
import { Settings } from './pages/Settings.jsx';

// Hash routes: #/ · #/r/<folder>/<tab> · #/settings
function useRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

export function App() {
  const [auth, setAuth] = useState(null);
  const route = useRoute();
  useEffect(() => {
    api('/api/me').then((r) => setAuth(r.loggedIn)).catch(() => setAuth(false));
    const out = () => setAuth(false);
    window.addEventListener('logged-out', out);
    return () => window.removeEventListener('logged-out', out);
  }, []);

  if (auth === null) return null;
  if (!auth) return <Login onDone={() => setAuth(true)} />;

  const logout = () => api('/api/logout', { method: 'POST' }).then(() => setAuth(false));
  let page = <Home />;
  if (route[0] === 'r' && route[1]) page = <Reform folder={route[1]} tab={route[2] || 'proposal'} />;
  else if (route[0] === 'settings') page = <Settings />;

  return (
    <>
      <header className="top">
        <a href="#/" className="brand"><span>■</span> Open Reform <b>Studio</b></a>
        <nav>
          <a href="#/">Reforms</a>
          <a href="#/settings">Settings</a>
          <button className="link" onClick={logout}>Log out</button>
        </nav>
      </header>
      <main>{page}</main>
    </>
  );
}
