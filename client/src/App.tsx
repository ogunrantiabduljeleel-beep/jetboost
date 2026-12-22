import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api'; import { Ctx, type Me } from './ctx'; import { Mark } from './ui';
import Discover from './Discover'; import Saved from './Saved'; import Studio from './Studio'; import Insights from './Insights';
const VIEWS: Record<string, [string, () => JSX.Element | null]> = { discover: ['Discover', Discover], saved: ['Saved', Saved], studio: ['Vendor studio', Studio], insights: ['Insights', Insights] };
const read = () => (location.hash.slice(1) in VIEWS ? location.hash.slice(1) : 'discover');
export default function App() {
  const [me, setMe] = useState<Me>({ user: null, business: null }), [view, setView] = useState(read()), [msg, setMsg] = useState(''), [saved, setSaved] = useState<Set<number>>(new Set()), t = useRef(0);
  const toast = useCallback((m: string) => { setMsg(m); clearTimeout(t.current); t.current = window.setTimeout(() => setMsg(''), 2600); }, []);
  const refresh = useCallback(async () => {
    const m = await api<Me>('/me'); setMe(m);
    setSaved(m.user ? new Set((await api<any[]>('/favourites').catch(() => [])).map(b => b.id)) : new Set());
  }, []);
  const go = useCallback((v: string) => { location.hash = v; setView(v); }, []);
  const toggleSave = useCallback(async (id: number) => {
    const on = !saved.has(id);
    try { await api('/favourites/' + id, { method: on ? 'POST' : 'DELETE' }); setSaved(s => { const n = new Set(s); on ? n.add(id) : n.delete(id); return n; }); toast(on ? 'Saved' : 'Removed'); } catch (e: any) { toast(e.message); }
  }, [saved, toast]);
  useEffect(() => { refresh().catch(e => toast(e.message)); const h = () => setView(read()); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, [refresh, toast]);
  const View = VIEWS[view][1];
  return (
    <Ctx.Provider value={{ me, refresh, toast, go, saved, toggleSave }}>
      <header><div className="logo"><Mark /><span>Jet<i>Boost</i></span></div>
        <nav aria-label="Main">{Object.entries(VIEWS).map(([k, [label]]) => <button key={k} aria-current={view === k} onClick={() => go(k)}>{label}</button>)}</nav>
        <div>{me.user && <><span className="meta">{me.user.email}</span> <button className="btn alt" onClick={async () => { await api('/auth/logout', { method: 'POST' }); await refresh(); }}>Sign out</button></>}</div></header>
      <main key={view} className="in"><View /></main>
      <footer className="foot"><div><b>JetBoost</b> · Discover and promote local businesses</div><div><a href="/privacy.html">Privacy</a> <a href="/data-deletion.html">Data deletion</a></div></footer>
      {msg && <div className="toast" role="status">{msg}</div>}
    </Ctx.Provider>);
}
