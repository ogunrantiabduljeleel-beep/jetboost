import { useState, type FormEvent } from 'react';
import { api } from '../lib/api'; import { useApp } from '../lib/ctx';
export default function AuthForm({ msg }: { msg: string }) {
  const { refresh, toast } = useApp(); const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [forgot, setForgot] = useState(false), [sent, setSent] = useState(false);
  const go = async (kind: 'login' | 'register') => { try { await api('/auth/' + kind, { method: 'POST', body: { email, password } }); await refresh(); } catch (e: any) { toast(e.message); } };
  const sendLink = async (e: FormEvent) => { e.preventDefault(); try { await api('/auth/forgot', { method: 'POST', body: { email } }); setSent(true); } catch (x: any) { toast(x.message); } };
  if (forgot) return (<><h1>Reset your password</h1><p className="sub">Enter your account email and we will send you a link to choose a new password.</p>
    <form className="card" style={{ maxWidth: 440 }} onSubmit={sendLink}>
      {sent ? <p style={{ margin: 0 }}>If an account exists for <b>{email}</b>, a reset link is on its way. It works for one hour. Check your spam folder too.</p> : <>
        <label htmlFor="fe">Email</label><input id="fe" type="email" className="full" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
        <div className="row"><button className="btn" type="submit">Send reset link</button></div></>}
      <div className="row"><button type="button" className="linkbtn" onClick={() => { setForgot(false); setSent(false); }}>Back to sign in</button></div></form></>);
  return (<><h1>Sign in to continue</h1><p className="sub">{msg}</p>
    <form className="card" style={{ maxWidth: 440 }} onSubmit={(e: FormEvent) => { e.preventDefault(); go('login'); }}>
      <label htmlFor="em">Email</label><input id="em" type="email" className="full" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
      <label htmlFor="pw">Password (8+ characters)</label><input id="pw" type="password" className="full" required minLength={8} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
      <div className="row"><button className="btn" type="submit">Sign in</button><button className="btn alt" type="button" onClick={() => go('register')}>Create account</button></div>
      <div className="row"><button type="button" className="linkbtn" onClick={() => setForgot(true)}>Forgot your password?</button></div></form></>);
}
