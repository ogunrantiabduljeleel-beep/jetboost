import { useEffect, useState } from 'react';
import { api, CATS } from './api'; import { useApp } from './ctx'; import Card from './Card'; import { CountUp, Skeleton } from './ui';
const qs = (o: Record<string, string>) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();
export default function Discover() {
  const { toast } = useApp();
  const [f, setF] = useState({ q: '', category: '', city: '' }), [data, setData] = useState<any>(null), [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true; const t = setTimeout(async () => {
      try { const [ads, list, st] = await Promise.all([api('/ads/feed?' + qs({ category: f.category, city: f.city })), api('/businesses?' + qs(f)), api('/stats')]); if (live) setData({ ads, list, st }); }
      catch (e: any) { toast(e.message); }
    }, 250); return () => { live = false; clearTimeout(t); };
  }, [f, tick]);
  const demo = async (on: boolean) => { try { if (on) { const j = await api('/demo', { method: 'POST' }); toast(`Loaded ${j.loaded} demo businesses`); } else { if (!confirm('Remove all demo businesses and their ads?')) return; await api('/demo', { method: 'DELETE' }); toast('Demo data removed'); } setTick(x => x + 1); } catch (e: any) { toast(e.message); } };
  if (!data) return <Skeleton />;
  const { ads, list, st } = data, all = [...ads.map((a: any) => [{ id: a.business_id, name: a.name, logo: a.logo, category: a.category, city: a.city, demo: a.demo }, a]), ...list.map((b: any) => [b, null])];
  const half = CATS.map(c => <span key={c}>{c}<i> ✦ </i></span>), cities = ['Businesses', 'Live ads', 'Cities', 'Enquiries'], nums = [st.businesses, st.ads, st.cities, st.enquiries];
  return (<>
    <section className="hero"><div className="blob b1" /><div className="blob b2" /><div className="blob b3" />
      <span className="eyebrow">Built for Nigeria's small businesses</span>
      <h1>{'Find the makers and sellers near you'.split(' ').map((w, i) => <span key={i} style={{ '--w': i } as React.CSSProperties}>{w} </span>)}</h1>
      <p className="sub">Browse local brands, save your favourites and message vendors straight on WhatsApp.</p>
      <div className="stats">{cities.map((c, i) => <div key={c}><b><CountUp n={nums[i]} /></b>{c}</div>)}</div></section>
    <div className="marquee" aria-hidden="true"><div className="track">{half}{half}{half}{half}</div></div>
    <div className="pills">{['', ...CATS].map(c => <button key={c} className={`pill${f.category === c ? ' on' : ''}`} onClick={() => setF({ ...f, category: c })}>{c || 'All'}</button>)}</div>
    <div className="bar"><input className="grow" type="search" placeholder="Search businesses or products" value={f.q} aria-label="Search" onChange={e => setF({ ...f, q: e.target.value })} />
      <input placeholder="City" value={f.city} aria-label="City" onChange={e => setF({ ...f, city: e.target.value })} /></div>
    {all.length ? <div className="grid">{all.map(([b, a]: any, i: number) => <Card key={(a ? 'a' : 'b') + (a ? a.id : b.id)} b={b} ad={a || undefined} i={i} />)}</div>
      : <div className="empty">No businesses match yet.{st.demoAllowed && <><br /><br /><button className="btn" onClick={() => demo(true)}>Load 5 demo businesses</button></>}</div>}
    {st.demoAllowed && <p className="meta demo">Demo data: {st.demo} businesses {st.demo ? <button className="btn alt" onClick={() => demo(false)}>Remove demo data</button> : <button className="btn alt" onClick={() => demo(true)}>Load demo data</button>}</p>}
  </>);
}
