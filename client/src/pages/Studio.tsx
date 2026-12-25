import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, CATS } from '../lib/api'; import { useApp } from '../lib/ctx'; import AuthForm from '../components/AuthForm'; import BizSwitch from '../components/BizSwitch';
const fileURL = (f?: File) => new Promise<string>((res, rej) => { if (!f) return res(''); const img = new Image(), u = URL.createObjectURL(f);
  img.onload = () => { const k = Math.min(1, 256 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/webp', 0.85)); };
  img.onerror = () => rej(new Error('That image could not be read. Try a PNG or JPEG.')); img.src = u; });
const blankBiz = { name: '', category: 'Fashion', city: '', whatsapp: '', about: '' };
export default function Studio() {
  const { me, refresh, toast, go } = useApp();
  const [creating, setCreating] = useState(false), b = creating ? null : me.business;
  const fromBiz = () => b ? { name: b.name, category: b.category, city: b.city, whatsapp: b.whatsapp, about: b.about } : blankBiz;
  const blankAd = () => ({ id: 0, headline: '', body: '', category: b?.category ?? 'Fashion', city: b?.city ?? '', budget: '10000' });
  const [form, setForm] = useState(fromBiz), [file, setFile] = useState<File>(), [prods, setProds] = useState<any[]>([]), [ints, setInts] = useState<any[]>([]), [fb, setFb] = useState<any>(null), [ads, setAds] = useState<any[]>([]), [pn, setPn] = useState(''), [pp, setPp] = useState(''), [ad, setAd] = useState(blankAd);
  useEffect(() => { setForm(fromBiz()); setFile(undefined); setAd(blankAd()); }, [b?.id, creating]);
  const load = useCallback(async () => {
    if (!me.user) return;
    const list = await api('/integrations'); setInts(list);
    setFb(list.find((i: any) => i.id === 'facebook' && i.connected) ? await api('/integrations/facebook/pages').catch(() => null) : null);
    if (b) { setProds((await api('/businesses/' + b.id)).products); setAds((await api('/analytics')).ads); } else { setProds([]); setAds([]); }
  }, [me.user, b?.id]);
  useEffect(() => { load().catch(e => toast(e.message)); }, [load]);
  const run = (fn: () => Promise<any>, ok?: string) => async () => { try { await fn(); if (ok) toast(ok); await load(); } catch (e: any) { toast(e.message); } };
  if (!me.user) return <AuthForm msg="Create an account to register your business and run ads." />;
  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });
  const saveBiz = async (e: FormEvent) => { e.preventDefault(); try { const s = await api('/business', { method: 'POST', body: { ...form, id: b?.id, logo: await fileURL(file) } }); toast(b ? 'Business saved' : 'Business added'); localStorage.setItem('jb_biz', String(s.id)); setCreating(false); await refresh(); } catch (x: any) { toast(x.message); } };
  const delBiz = async () => { if (!b || !confirm(`Delete "${b.name}" with its products and ads? This cannot be undone.`)) return; try { await api('/business/' + b.id, { method: 'DELETE' }); localStorage.removeItem('jb_biz'); toast('Business deleted'); await refresh(); } catch (x: any) { toast(x.message); } };
  const submitAd = async (status?: 'draft' | 'active') => { try {
    const body: any = { headline: ad.headline, body: ad.body, category: ad.category, city: ad.city, budget: ad.budget, ...(status ? { status } : {}) };
    if (ad.id) await api('/ads/' + ad.id, { method: 'PATCH', body }); else await api('/ads', { method: 'POST', body });
    toast(status === 'draft' ? 'Draft saved. Come back to finish it any time.' : status === 'active' ? 'Ad published' : 'Changes saved'); setAd(blankAd());
    if (status === 'active') go('insights'); else await load(); } catch (x: any) { toast(x.message); } };
  const editing = ads.find(a => a.id === ad.id);
  return (<><h1>Promote your business</h1>
    <BizSwitch onAdd={() => setCreating(true)} />
    {b?.hidden && <p className="warn">This business is currently hidden from the public by an administrator.</p>}
    {creating && <p className="meta">Adding a new business. <button className="chip" onClick={() => setCreating(false)}>Cancel</button></p>}
    <div className="two"><section><h2>{b ? 'Your business' : 'New business'}</h2>
      {b && <div className="linkbox"><span className="meta">Your public page</span><code>{location.origin}/b/{b.id}</code><button type="button" className="btn alt" onClick={async () => { try { await navigator.clipboard.writeText(`${location.origin}/b/${b.id}`); toast('Link copied. Share it anywhere.'); } catch { toast('Copy it by hand'); } }}>Copy link</button><a className="btn alt" href={`/b/${b.id}`} target="_blank" rel="noopener noreferrer">Open</a></div>}
      <form onSubmit={saveBiz}>
        <label htmlFor="bn">Business name</label><input id="bn" className="full" value={form.name} onChange={set('name')} required />
        <label htmlFor="bc">Category</label><select id="bc" className="full" value={form.category} onChange={set('category')}>{CATS.map(c => <option key={c}>{c}</option>)}</select>
        <label htmlFor="bl">City</label><input id="bl" className="full" value={form.city} onChange={set('city')} required />
        <label htmlFor="bw">WhatsApp number with country code</label><input id="bw" className="full" inputMode="tel" placeholder="2348012345678" value={form.whatsapp} onChange={set('whatsapp')} />
        <label htmlFor="ba">About</label><textarea id="ba" rows={2} value={form.about} onChange={set('about')} />
        <label htmlFor="bg">Logo (any PNG, JPEG or WebP image; it is resized automatically)</label><input id="bg" type="file" accept="image/png,image/jpeg,image/webp" className="full" onChange={e => setFile(e.target.files?.[0])} />
        <div className="row" style={{ marginTop: 12 }}><button className="btn">{b ? 'Save changes' : 'Save business'}</button>{b && <button type="button" className="btn alt" onClick={delBiz}>Delete this business</button>}</div></form>
      {b && <><h2 style={{ marginTop: 24 }}>Products and services</h2>
        <div className="chips">{prods.length ? prods.map(p => <button key={p.id} className="chip" title="Remove" onClick={run(() => api('/business/products/' + p.id, { method: 'DELETE' }))}>{p.name} {p.price} ✕</button>) : <span className="meta">None yet</span>}</div>
        <form className="bar" style={{ marginTop: 10 }} onSubmit={e => { e.preventDefault(); run(async () => { await api('/business/products', { method: 'POST', body: { name: pn, price: pp } }); setPn(''); setPp(''); })(); }}>
          <input placeholder="Name" required value={pn} onChange={e => setPn(e.target.value)} /><input placeholder="Price" value={pp} onChange={e => setPp(e.target.value)} /><button className="btn alt">Add</button></form></>}
      <h2 style={{ marginTop: 24 }}>Connected accounts</h2><p className="meta">Accounts you connect here belong to this business only. Each business connects its own.</p>
      <div className="grid" style={{ gridTemplateColumns: '1fr' }}>{ints.map(i => <div className="card" key={i.id}><b>{i.label}</b>
        <div className="meta">{i.connected ? (i.configured ? 'Connected' : 'Connected, but not usable until this platform is fully set up') : i.configured ? 'Not connected' : me.isAdmin ? 'Not set up yet. Add its keys in Render under Environment.' : 'Coming soon'}</div>
        {i.id === 'facebook' && fb?.pages?.length > 0 && <><label>Page to show</label><select className="full" value={fb.selected ?? ''} onChange={e => run(() => api('/integrations/facebook/page', { method: 'POST', body: { pageId: e.target.value } }), 'Page updated')()}>{fb.pages.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></>}
        {i.connected ? <div className="row"><button className="btn alt" onClick={run(() => api('/integrations/' + i.id, { method: 'DELETE' }))}>Disconnect</button></div>
          : i.configured ? <div className="row">{b ? <a className="btn" href={`/auth/${i.id}/start?business=${b.id}`}>Connect</a> : <span className="meta">Save the business first</span>}</div> : null}</div>)}</div></section>
      <section id="adform"><h2>{ad.id ? 'Edit ad' : 'Create an ad'}</h2>
        {b ? <><form onSubmit={e => { e.preventDefault(); submitAd(ad.id ? undefined : 'active'); }}>
          <label htmlFor="ah">Headline</label><input id="ah" className="full" maxLength={80} value={ad.headline} onChange={e => setAd({ ...ad, headline: e.target.value })} />
          <label htmlFor="ab">Details</label><textarea id="ab" rows={2} maxLength={160} value={ad.body} onChange={e => setAd({ ...ad, body: e.target.value })} />
          <label htmlFor="ag">Target category</label><select id="ag" className="full" value={ad.category} onChange={e => setAd({ ...ad, category: e.target.value })}>{CATS.map(c => <option key={c}>{c}</option>)}</select>
          <label htmlFor="at">Target city</label><input id="at" className="full" required value={ad.city} onChange={e => setAd({ ...ad, city: e.target.value })} />
          <label htmlFor="am">Budget (₦, for reporting)</label><input id="am" type="number" min={0} className="full" value={ad.budget} onChange={e => setAd({ ...ad, budget: e.target.value })} />
          <div className="row" style={{ marginTop: 12 }}>{ad.id ? <><button className="btn">Save changes</button>{editing?.status === 'draft' && <button type="button" className="btn alt" onClick={() => submitAd('active')}>Publish now</button>}<button type="button" className="btn alt" onClick={() => setAd(blankAd())}>Cancel</button></>
            : <><button className="btn">Publish ad</button><button type="button" className="btn alt" onClick={() => submitAd('draft')}>Save as draft</button></>}</div></form>
          <h2 style={{ marginTop: 24 }}>Your ads</h2>
          {ads.length ? ads.map(a => <div className="card" style={{ marginBottom: 8 }} key={a.id}><b>{a.headline || 'Untitled draft'}</b><div className="meta"><span className={`st ${a.status}`}>{a.status}</span> {a.category}, {a.city}</div>
            <div className="row"><button className="btn alt" onClick={() => { setAd({ id: a.id, headline: a.headline, body: a.body, category: a.category, city: a.city, budget: String(a.budget) }); document.getElementById('adform')?.scrollIntoView({ behavior: 'smooth' }); }}>Edit</button>
              {a.status === 'draft' ? <button className="btn alt" onClick={run(() => api('/ads/' + a.id, { method: 'PATCH', body: { status: 'active' } }), 'Ad published')}>Publish</button>
                : <button className="btn alt" onClick={run(() => api('/ads/' + a.id, { method: 'PATCH', body: { status: a.status === 'active' ? 'paused' : 'active' } }))}>{a.status === 'active' ? 'Pause' : 'Resume'}</button>}
              <button className="btn alt" onClick={() => { if (confirm('Delete this ad?')) run(() => api('/ads/' + a.id, { method: 'DELETE' }))(); }}>Delete</button></div></div>) : <div className="empty">No ads yet. Save a draft now and finish it later.</div>}</>
          : <div className="empty">Save your business first to unlock ads.</div>}</section></div>
    <p style={{ marginTop: 30 }} className="meta"><button className="btn alt" onClick={async () => { if (!confirm('Delete your account and all data? This cannot be undone.')) return; try { await api('/account', { method: 'DELETE' }); localStorage.removeItem('jb_biz'); go('discover'); await refresh(); toast('Account deleted'); } catch (e: any) { toast(e.message); } }}>Delete my account</button> <a href="/privacy.html">Privacy</a> · <a href="/data-deletion.html">Data deletion</a></p></>);
}
