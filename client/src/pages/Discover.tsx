import { useEffect, useState } from 'react';
import { api, CATS } from '../lib/api'; import { useApp } from '../lib/ctx'; import Card from '../components/Card'; import { CountUp, Logo, Rotator, Skeleton, useReveal } from '../components/ui';
const qs = (o: Record<string, string>) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();
const STEPS = [['Discover', 'Search local businesses by category and city.'], ['Save', 'Keep your favourites in one place and come back to them.'], ['Chat', 'Message vendors directly on WhatsApp to order or ask.']];
export default function Discover() {
  const { toast, go, me } = useApp();
  const [f, setF] = useState({ q: '', category: '', city: '' }), [data, setData] = useState<any>(null), [tick, setTick] = useState(0);
  useReveal(data);
  useEffect(() => {
    let live = true; const t = setTimeout(async () => {
      try { const [ads, list, st] = await Promise.all([api('/ads/feed?' + qs({ category: f.category, city: f.city })), api('/businesses?' + qs(f)), api('/stats')]); if (live) setData({ ads, list, st }); }
      catch (e: any) { toast(e.message); }
    }, 250); return () => { live = false; clearTimeout(t); };
  }, [f, tick]);
  const demo = async (on: boolean) => { try { if (on) { const j = await api('/demo', { method: 'POST' }); toast(`Loaded ${j.loaded} demo businesses`); } else { if (!confirm('Remove all demo businesses and their ads?')) return; await api('/demo', { method: 'DELETE' }); toast('Demo data removed'); } setTick(x => x + 1); } catch (e: any) { toast(e.message); } };
  if (!data) return <Skeleton />;
  const { ads, list, st } = data, labels = ['Businesses', 'Live ads', 'Cities', 'Enquiries'], nums = [st.businesses, st.ads, st.cities, st.enquiries], filtered = !!(f.q || f.category || f.city);
  const featured = ads.map((a: any) => [{ id: a.business_id, name: a.name, logo: a.logo, category: a.category, city: a.city, demo: a.demo }, a]);
  const preview = [...featured.map(([b]: any) => b), ...list].filter((b: any, i: number, arr: any[]) => arr.findIndex(x => x.id === b.id) === i).slice(0, 3);
  const fill = [{ id: -1, name: 'Your business', category: 'Fashion', city: 'Lagos' }, { id: -2, name: 'Your brand here', category: 'Food', city: 'Abuja' }, { id: -3, name: 'Your shop', category: 'Crafts', city: 'Kano' }];
  while (preview.length < 3) preview.push(fill[preview.length]);
  return (<>
    <section className="hero"><div className="blob b1" /><div className="blob b2" />
      <div className="hero-grid"><div>
        <span className="eyebrow">Business discovery for Nigeria</span>
        <h1><span style={{ '--w': 0 } as React.CSSProperties}>Find</span> <span style={{ '--w': 1 } as React.CSSProperties}>the</span> <Rotator words={['makers', 'tailors', 'caterers', 'stylists', 'repairers']} /> <span style={{ '--w': 3 } as React.CSSProperties}>near</span> <span style={{ '--w': 4 } as React.CSSProperties}>you</span></h1>
        <p className="sub">Browse trusted local brands, save your favourites and message vendors straight on WhatsApp.</p></div>
        <div className="stack" aria-hidden="true">{preview.map((b: any, i: number) => <div key={b.id} className="mini" style={{ '--k': i } as React.CSSProperties}><Logo b={b} /><div><b>{b.name}</b><span>{b.category} · {b.city}</span></div>{i === 0 && <em>Sponsored</em>}</div>)}</div></div>
      <div className="stats">{labels.map((c, i) => <div key={c}><b><CountUp n={nums[i]} /></b>{c}</div>)}</div></section>
    {!filtered && <section className="steps">{STEPS.map(([t, d], i) => <div className="step reveal" style={{ '--i': i } as React.CSSProperties} key={t}><b className="n">{i + 1}</b><h3>{t}</h3><p className="meta">{d}</p></div>)}</section>}
    <div className="pills">{['', ...CATS].map(c => <button key={c} className={`pill${f.category === c ? ' on' : ''}`} onClick={() => setF({ ...f, category: c })}>{c || 'All'}</button>)}</div>
    <div className="bar"><input className="grow" type="search" placeholder="Search businesses or products" value={f.q} aria-label="Search" onChange={e => setF({ ...f, q: e.target.value })} />
      <input placeholder="City" value={f.city} aria-label="City" onChange={e => setF({ ...f, city: e.target.value })} /></div>
    {featured.length > 0 && <><div className="sec reveal"><h2>Featured</h2><span className="meta">{featured.length} sponsored</span></div>
      <div className="grid">{featured.map(([b, a]: any, i: number) => <Card key={'a' + a.id} b={b} ad={a} i={i} />)}</div></>}
    <div className="sec reveal"><h2>All businesses</h2><span className="meta">{list.length} found</span></div>
    {list.length ? <div className="grid">{list.map((b: any, i: number) => <Card key={'b' + b.id} b={b} i={i} />)}</div>
      : <div className="empty">No businesses match yet.{st.demoAllowed && <><br /><br /><button className="btn" onClick={() => demo(true)}>Load 5 demo businesses</button></>}</div>}
    {!me.business && <section className="cta reveal"><div><h2>Own a business?</h2><p className="meta">List it in minutes, connect your social accounts and run ads that reach nearby customers.</p></div><button className="btn" onClick={() => go('studio')}>List your business</button></section>}
    {st.demoAllowed && <p className="meta demo">Demo data: {st.demo} businesses {st.demo ? <button className="btn alt" onClick={() => demo(false)}>Remove demo data</button> : <button className="btn alt" onClick={() => demo(true)}>Load demo data</button>}</p>}
  </>);
}
