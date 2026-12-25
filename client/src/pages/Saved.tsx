import { useEffect, useState } from 'react';
import { api } from '../lib/api'; import { useApp } from '../lib/ctx'; import Card from '../components/Card'; import AuthForm from '../components/AuthForm';
export default function Saved() {
  const { me, saved } = useApp(); const [list, setList] = useState<any[] | null>(null), [err, setErr] = useState('');
  useEffect(() => { if (me.user) api('/favourites').then(l => { setList(l); setErr(''); }).catch(e => setErr(e.message)); }, [me.user, saved]);
  if (!me.user) return <AuthForm msg={sessionStorage.getItem('jb_pending_save') ? 'Sign in or create an account and we will save that business for you.' : 'Sign in to see your saved businesses.'} />;
  return (<><h1>Saved businesses</h1>
    {err && <div className="empty">Could not load your saved businesses: {err}</div>}
    {!err && list && (list.length ? <div className="grid">{list.map((b, i) => <Card key={b.id} b={b} i={i} />)}</div> : <div className="empty">Nothing saved yet. Tap Save on any business and it will appear here.</div>)}</>);
}
