import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api } from './lib/api'; import { Ctx, type Me } from './lib/ctx'; import { Mark, useRevealAll } from './components/ui';
import Admin from './pages/Admin'; import ResetPassword from './pages/ResetPassword'; import BusinessPage from './pages/BusinessPage'; import Discover from './pages/Discover'; import Saved from './pages/Saved'; import Studio from './pages/Studio'; import Insights from './pages/Insights';
const VIEWS: Record<string, [string, () => JSX.Element | null]> = { discover: ['Discover', Discover], saved: ['Saved', Saved], studio: ['Vendor studio', Studio], insights: ['Insights', Insights], admin: ['Admin', Admin] };
const read = () => (location.hash.slice(1) in VIEWS ? location.hash.slice(1) : 'discover');
export default function App() {
  const [me, setMe] = useState<Me>({ user: null, business: null, businesses: [] }), [view, setView] = useState(read()), [msg, setMsg] = useState(''), [saved, setSaved] = useState<Set<number>>(new Set()), t = useRef(0);
  const toast = useCallback((m: string) => { setMsg(m); clearTimeout(t.current); t.current = window.setTimeout(() => setMsg(''), 2600); }, []);
  const refresh = useCallback(async () => {
    const m = await api<any>('/me');
    if (m.user) { const p = sessionStorage.getItem('jb_pending_save'); if (p) { sessionStorage.removeItem('jb_pending_save'); await api('/favourites/' + p, { method: 'POST' }).then(() => toast('Saved to your favourites')).catch(() => {}); } }
    const list: any[] = m.businesses || [], stored = Number(localStorage.getItem('jb_biz')), cur = list.find(b => b.id === stored) || list[0] || null;
    if (cur) localStorage.setItem('jb_biz', String(cur.id)); setMe({ user: m.user, businesses: list, business: cur, isAdmin: !!m.isAdmin });
    setSaved(m.user ? new Set((await api<any[]>('/favourites').catch(() => [])).map(b => b.id)) : new Set());
  }, [toast]);
  const selectBusiness = useCallback((id: number) => { localStorage.setItem('jb_biz', String(id)); setMe(m => ({ ...m, business: m.businesses.find(b => b.id === id) || m.business })); }, []);
  const go = useCallback((v: string) => { if (location.pathname !== '/') { location.href = '/#' + v; return; } location.hash = v; setView(v); }, []);
  const toggleSave = useCallback(async (id: number) => {
    const on = !saved.has(id);
    try { await api('/favourites/' + id, { method: on ? 'POST' : 'DELETE' }); setSaved(s => { const n = new Set(s); on ? n.add(id) : n.delete(id); return n; }); toast(on ? 'Saved' : 'Removed'); } catch (e: any) { toast(e.message); }
  }, [saved, toast]);
  useEffect(() => { refresh().catch(e => toast(e.message)); const h = () => setView(read()); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, [refresh, toast]);
  const navRef = useRef<HTMLElement>(null), [ind, setInd] = useState({ x: 0, w: 0 }), [sc, setSc] = useState(false);
  useLayoutEffect(() => { const place = () => { const b = navRef.current?.querySelector<HTMLElement>('[aria-current=true]'); if (b) setInd({ x: b.offsetLeft, w: b.offsetWidth }); }; place(); window.addEventListener('resize', place); return () => window.removeEventListener('resize', place); }, [view, me.isAdmin]);
  useEffect(() => { const h = () => setSc(window.scrollY > 8); h(); window.addEventListener('scroll', h, { passive: true }); return () => window.removeEventListener('scroll', h); }, []);
  const bm = /^\/b\/(\d+)\/?$/.exec(location.pathname), bizId = bm ? +bm[1] : 0, rt = /^#reset=(.+)$/.exec(location.hash), View = VIEWS[view][1];
  useRevealAll();
  return (
    <Ctx.Provider value={{ me, refresh, toast, go, saved, toggleSave, selectBusiness }}>
      <div key={view} className="route-bar" /><header className={sc ? 'scrolled' : ''}><div className="logo"><Mark /><span>Jet<i>Boost</i></span></div>
        <nav aria-label="Main" ref={navRef}>{Object.entries(VIEWS).filter(([k]) => k !== 'admin' || me.isAdmin).map(([k, [label]]) => <button key={k} aria-current={!bizId && !rt && view === k} onClick={() => go(k)}>{label}</button>)}<span className="ind" style={{ transform: `translateX(${ind.x}px)`, width: bizId ? 0 : ind.w }} /></nav>
        <div>{me.user && <><span className="meta">{me.user.email}</span> <button className="btn alt" onClick={async () => { await api('/auth/logout', { method: 'POST' }); await refresh(); }}>Sign out</button></>}</div></header>
      <main key={bizId || view} className="in">{rt ? <ResetPassword token={rt[1]} /> : bizId ? <BusinessPage id={bizId} /> : <View key={me.business?.id ?? 0} />}</main>
      <footer className="foot"><div><b>JetBoost</b> · Discover and promote local businesses</div><div><a href="/privacy.html">Privacy</a> <a href="/data-deletion.html">Data deletion</a></div></footer>
      {msg && <div className="toast" role="status">{msg}</div>}
    </Ctx.Provider>);
}
