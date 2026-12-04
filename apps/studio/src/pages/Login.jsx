import React, { useState } from 'react';
import { api } from '../api.js';

export function Login({ onDone }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    api('/api/login', { method: 'POST', body: { password } }).then(onDone).catch((err) => setError(err.message));
  };
  return (
    <form className="login card" onSubmit={submit}>
      <h1><span className="mark">■</span> Open Reform Studio</h1>
      <label>Password<input type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {error ? <p className="error">{error}</p> : null}
      <button className="primary">Log in</button>
    </form>
  );
}
