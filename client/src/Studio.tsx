import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, CATS } from './api'; import { useApp } from './ctx'; import AuthForm from './AuthForm';
const fileURL = (f?: File) => new Promise<string>((res, rej) => { if (!f) return res(''); const img = new Image(), u = URL.createObjectURL(f);
  img.onload = () => { const k = Math.min(1, 256 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/webp', 0.85)); };
  img.onerror = () => rej(new Error('That image could not be read. Try a PNG or JPEG.')); img.src = u; });
export default function Studio() {
  const { me, refresh, toast, go } = useApp();
  const b = me.business, [form, setForm] = useState({ name: b?.name ?? '', category: b?.category ?? 'Fashion', city: b?.city ?? '', whatsapp: b?.whatsapp ?? '', about: b?.about ?? '' }), [file, setFile] = useState<File>();
  const [prods, setProds] = useState<any[]>([]), [ints, setInts] = useState<any[]>([]), [fb, setFb] = useState<any>(null), [ads, setAds] = useState<any[]>([]), [pn, setPn] = useState(''), [pp, setPp] = useState('');
  const [ad, setAd] = useState({ headline: '', body: '', category: b?.category ?? 'Fashion', city: b?.city ?? '', budget: '10000' });
  const load = useCallback(async () => {
    if (!me.user) return;
    const list = await api('/integrations'); setInts(list);
    setFb(list.find((i: any) => i.id === 'facebook' && i.connected) ? await api('/integrations/facebook/pages').catch(() => null) : null);
    if (me.business) { setProds((await api('/businesses/' + me.business.id)).products); setAds((await api('/analytics')).ads); }
  }, [me.user, me.business?.id]);
  useEffect(() => { load().catch(e => toast(e.message)); }, [load]);
  const run = (fn: () => Promise<any>, ok?: string) => async () => { try { await fn(); if (ok) toast(ok); await load(); } catch (e: any) { toast(e.message); } };
  if (!me.user) return <AuthForm msg="Create an account to register your business and run ads." />;
  const saveBiz = async (e: FormEvent) => { e.preventDefault(); try { await api('/business', { method: 'POST', body: { ...form, logo: await fileURL(file) } }); toast('Business saved'); await refresh(); } catch (x: any) { toast(x.message); } };
  const publish = async (e: FormEvent) => { e.preventDefault(); try { await api('/ads', { method: 'POST', body: ad }); toast('Ad published'); go('insights'); } catch (x: any) { toast(x.message); } };
  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });
  return (<><h1>Promote your business</h1>
    <div className="two"><section><h2>Your business</h2>
      <form onSubmit={saveBiz}>
        <label htmlFor="bn">Business name</label><input id="bn" className="full" value={form.name} onChange={set('name')} required />
        <label htmlFor="bc">Category</label><select id="bc" className="full" value={form.category} onChange={set('category')}>{CATS.map(c => <option key={c}>{c}</option>)}</select>
        <label htmlFor="bl">City</label><input id="bl" className="full" value={form.city} onChange={set('city')} required />
        <label htmlFor="bw">WhatsApp number with country code</label><input id="bw" className="full" inputMode="tel" placeholder="2348012345678" value={form.whatsapp} onChange={set('whatsapp')} />
        <label htmlFor="ba">About</label><textarea id="ba" rows={2} value={form.about} onChange={set('about')} />
        <label htmlFor="bg">Logo (any PNG, JPEG or WebP image; it is resized automatically)</label><input id="bg" type="file" accept="image/png,image/jpeg,image/webp" className="full" onChange={e => setFile(e.target.files?.[0])} />
        <button className="btn" style={{ marginTop: 12 }}>{b ? 'Save changes' : 'Register business'}</button></form>
      {b && <><h2 style={{ marginTop: 24 }}>Products and services</h2>
        <div className="chips">{prods.length ? prods.map(p => <button key={p.id} className="chip" title="Remove" onClick={run(() => api('/business/products/' + p.id, { method: 'DELETE' }))}>{p.name} {p.price} ✕</button>) : <span className="meta">None yet</span>}</div>
        <form className="bar" style={{ marginTop: 10 }} onSubmit={e => { e.preventDefault(); run(async () => { await api('/business/products', { method: 'POST', body: { name: pn, price: pp } }); setPn(''); setPp(''); })(); }}>
          <input placeholder="Name" required value={pn} onChange={e => setPn(e.target.value)} /><input placeholder="Price" value={pp} onChange={e => setPp(e.target.value)} /><button className="btn alt">Add</button></form></>}
      <h2 style={{ marginTop: 24 }}>Connected accounts</h2>
      <div className="grid" style={{ gridTemplateColumns: '1fr' }}>{ints.map(i => <div className="card" key={i.id}><b>{i.label}</b>
        <div className="meta">{i.connected ? 'Connected' : i.configured ? 'Not connected' : 'Add credentials to server/.env first'}</div>
        {i.id === 'facebook' && fb?.pages?.length > 0 && <><label>Page to show</label><select className="full" value={fb.selected ?? ''} onChange={e => run(() => api('/integrations/facebook/page', { method: 'POST', body: { pageId: e.target.value } }), 'Page updated')()}>{fb.pages.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></>}
        {i.connected ? <div className="row"><button className="btn alt" onClick={run(() => api('/integrations/' + i.id, { method: 'DELETE' }))}>Disconnect</button></div>
          : i.configured ? <div className="row"><a className="btn" href={`/auth/${i.id}/start`}>Connect</a></div> : null}</div>)}</div></section>
      <section><h2>Create an ad</h2>
        {b ? <><form onSubmit={publish}>
          <label htmlFor="ah">Headline</label><input id="ah" className="full" maxLength={80} required value={ad.headline} onChange={e => setAd({ ...ad, headline: e.target.value })} />
          <label htmlFor="ab">Details</label><textarea id="ab" rows={2} maxLength={160} value={ad.body} onChange={e => setAd({ ...ad, body: e.target.value })} />
          <label htmlFor="ag">Target category</label><select id="ag" className="full" value={ad.category} onChange={e => setAd({ ...ad, category: e.target.value })}>{CATS.map(c => <option key={c}>{c}</option>)}</select>
          <label htmlFor="at">Target city</label><input id="at" className="full" required value={ad.city} onChange={e => setAd({ ...ad, city: e.target.value })} />
          <label htmlFor="am">Budget (₦, for reporting)</label><input id="am" type="number" min={0} className="full" value={ad.budget} onChange={e => setAd({ ...ad, budget: e.target.value })} />
          <button className="btn" style={{ marginTop: 12 }}>Publish ad</button></form>
          <h2 style={{ marginTop: 24 }}>Your ads</h2>
          {ads.length ? ads.map(a => <div className="card" style={{ marginBottom: 8 }} key={a.id}><b>{a.headline}</b><div className="meta">{a.category}, {a.city}: {a.status}</div>
            <div className="row"><button className="btn alt" onClick={run(() => api('/ads/' + a.id, { method: 'PATCH', body: { status: a.status === 'active' ? 'paused' : 'active' } }))}>{a.status === 'active' ? 'Pause' : 'Resume'}</button></div></div>) : <div className="empty">No ads yet.</div>}</>
          : <div className="empty">Register your business to unlock ads.</div>}</section></div>
    <p style={{ marginTop: 30 }} className="meta"><button className="btn alt" onClick={async () => { if (!confirm('Delete your account and all data? This cannot be undone.')) return; try { await api('/account', { method: 'DELETE' }); go('discover'); await refresh(); toast('Account deleted'); } catch (e: any) { toast(e.message); } }}>Delete my account</button> <a href="/privacy.html">Privacy</a> · <a href="/data-deletion.html">Data deletion</a></p></>);
}
