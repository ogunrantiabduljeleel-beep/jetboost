import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api'; import { useApp } from '../lib/ctx'; import { Logo, Skeleton } from '../components/ui';
export default function BusinessPage({ id }: { id: number }) {
  const { me, toast, go, saved, toggleSave } = useApp();
  const [d, setD] = useState<any>(null), [s, setS] = useState<Record<string, any>>({}), [err, setErr] = useState(''), [rep, setRep] = useState(false), [rf, setRf] = useState({ reason: 'spam', details: '', contact: '' });
  useEffect(() => {
    api('/businesses/' + id).then(b => { setD(b); document.title = `${b.name} · JetBoost`; }).catch(e => setErr(e.message));
    api('/businesses/' + id + '/social').then(setS).catch(() => {});
  }, [id]);
  const share = async () => { try { if (navigator.share) await navigator.share({ title: d.name, text: `${d.name} on JetBoost`, url: location.href }); else { await navigator.clipboard.writeText(location.href); toast('Link copied'); } } catch { /* cancelled */ } };
  const wa = async () => { try { const j = await api('/whatsapp/' + id); window.open(j.url, '_blank', 'noopener'); } catch (e: any) { toast(e.message); } };
  const sendReport = async (e: FormEvent) => { e.preventDefault(); try { await api('/reports', { method: 'POST', body: { businessId: id, ...rf } }); toast('Thank you. We will review this listing.'); setRep(false); } catch (x: any) { toast(x.message); } };
  if (err) return <div className="empty">{err}<br /><br /><a className="btn" href="/">Back to Discover</a></div>;
  if (!d) return <Skeleton />;
  const isSaved = saved.has(id);
  return (<>
    <a className="back" href="/">← All businesses</a>
    <section className="bizhead"><Logo b={d} /><div><h1>{d.name}</h1><p className="meta">{d.category} in {d.city}</p></div></section>
    {d.about && <p className="lead">{d.about}</p>}
    <div className="row" style={{ marginBottom: 8 }}>
      <button className="btn wa" onClick={wa}>WhatsApp</button>
      <button className="btn alt" aria-pressed={isSaved} onClick={() => { if (me.user) toggleSave(id); else { sessionStorage.setItem('jb_pending_save', String(id)); go('saved'); } }}>{isSaved ? '♥ Saved' : '♡ Save'}</button>
      <button className="btn alt" onClick={share}>Share</button></div>
    <div className="sec"><h2>Products and services</h2></div>
    {d.products.length ? <div className="plist">{d.products.map((p: any) => <div className="prow" key={p.id}><div><b>{p.name}</b>{p.description && <div className="meta">{p.description}</div>}</div><span className="price">{p.price}</span></div>)}</div> : <div className="empty">No products listed yet.</div>}
    {Object.entries(s).map(([p, v]: [string, any]) => <div key={p}>
      <div className="sec"><h2 style={{ textTransform: 'capitalize' }}>{p}{v.account ? ` · ${v.account.name}` : ''}</h2>{v.account?.subscribers && <span className="meta">{v.account.subscribers} subscribers</span>}</div>
      {v.error ? <p className="meta">{v.error}</p> : <>
        {!!v.collections?.length && <div className="chips" style={{ marginBottom: 8 }}>{v.collections.map((c: any) => <a className="chip" key={c.id} href={c.url} target="_blank" rel="noopener noreferrer">{c.name}</a>)}</div>}
        {!v.items.length && <p className="meta">Nothing to show yet.</p>}<div className="feed big">{v.items.map((it: any) => <a key={it.id} href={it.url} target="_blank" rel="noopener noreferrer">{it.image ? <img src={it.image} alt={it.title} loading="lazy" /> : it.title}</a>)}</div></>}
    </div>)}
    <p className="meta" style={{ marginTop: 34 }}>{rep ? null : <button className="linkbtn" onClick={() => setRep(true)}>Report this business</button>}</p>
    {rep && <form className="card" style={{ maxWidth: 460, marginTop: 14 }} onSubmit={sendReport}><b>Report this business</b>
      <label htmlFor="rr">Reason</label><select id="rr" className="full" value={rf.reason} onChange={e => setRf({ ...rf, reason: e.target.value })}><option value="spam">Spam or scam</option><option value="fake">Fake or misleading</option><option value="offensive">Offensive content</option><option value="wrong">Wrong information</option><option value="other">Something else</option></select>
      <label htmlFor="rd">Details (optional)</label><textarea id="rd" rows={3} maxLength={500} value={rf.details} onChange={e => setRf({ ...rf, details: e.target.value })} />
      <label htmlFor="rc">Your email or phone (optional)</label><input id="rc" className="full" maxLength={120} value={rf.contact} onChange={e => setRf({ ...rf, contact: e.target.value })} />
      <div className="row"><button className="btn">Send report</button><button type="button" className="btn alt" onClick={() => setRep(false)}>Cancel</button></div></form>}
  </>);
}
