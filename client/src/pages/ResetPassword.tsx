import { useState, type FormEvent } from 'react';
import { api } from '../lib/api'; import { useApp } from '../lib/ctx';
export default function ResetPassword({ token }: { token: string }) {
  const { refresh, toast, go } = useApp(); const [pw, setPw] = useState(''), [pw2, setPw2] = useState('');
  const submit = async (e: FormEvent) => { e.preventDefault(); if (pw !== pw2) { toast('The two passwords do not match'); return; }
    try { await api('/auth/reset', { method: 'POST', body: { token, password: pw } }); history.replaceState(null, '', '/#studio'); toast('Password changed. You are signed in.'); await refresh(); go('studio'); } catch (x: any) { toast(x.message); } };
  return (<><h1>Choose a new password</h1><p className="sub">Use at least 8 characters.</p>
    <form className="card" style={{ maxWidth: 440 }} onSubmit={submit}>
      <label htmlFor="np">New password</label><input id="np" type="password" className="full" required minLength={8} autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} />
      <label htmlFor="np2">Repeat the password</label><input id="np2" type="password" className="full" required minLength={8} autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} />
      <div className="row"><button className="btn" type="submit">Save new password</button></div></form></>);
}
