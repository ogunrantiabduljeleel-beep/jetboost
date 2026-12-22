import { useState, type FormEvent } from 'react';
import { api } from './api'; import { useApp } from './ctx';
export default function AuthForm({ msg }: { msg: string }) {
  const { refresh, toast } = useApp(); const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const go = async (kind: 'login' | 'register') => { try { await api('/auth/' + kind, { method: 'POST', body: { email, password } }); await refresh(); } catch (e: any) { toast(e.message); } };
  return (<><h1>Sign in to continue</h1><p className="sub">{msg}</p>
    <form className="card" style={{ maxWidth: 440 }} onSubmit={(e: FormEvent) => { e.preventDefault(); go('login'); }}>
      <label htmlFor="em">Email</label><input id="em" type="email" className="full" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
      <label htmlFor="pw">Password (8+ characters)</label><input id="pw" type="password" className="full" required minLength={8} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
      <div className="row"><button className="btn" type="submit">Sign in</button><button className="btn alt" type="button" onClick={() => go('register')}>Create account</button></div></form></>);
}
