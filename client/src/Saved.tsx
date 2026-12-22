import { useEffect, useState } from 'react';
import { api } from './api'; import { useApp } from './ctx'; import Card from './Card'; import AuthForm from './AuthForm';
export default function Saved() {
  const { me, saved } = useApp(); const [list, setList] = useState<any[] | null>(null);
  useEffect(() => { if (me.user) api('/favourites').then(setList).catch(() => setList([])); }, [me.user, saved]);
  if (!me.user) return <AuthForm msg="Sign in to see your saved businesses." />;
  return <><h1>Saved businesses</h1>{list && (list.length ? <div className="grid">{list.map((b, i) => <Card key={b.id} b={b} i={i} />)}</div> : <div className="empty">Nothing saved yet. Tap Save on any business.</div>)}</>;
}
