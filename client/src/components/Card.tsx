import { useState, type CSSProperties, type PointerEvent } from 'react';
import { api } from '../lib/api'; import { useApp } from '../lib/ctx'; import { Logo } from './ui';
export default function Card({ b, ad, i = 0 }: { b: any; ad?: any; i?: number }) {
  const { me, toast, go, saved, toggleSave } = useApp();
  const [open, setOpen] = useState(false), [detail, setDetail] = useState<any>(null), isSaved = saved.has(b.id);
  async function view() {
    if (open) { setOpen(false); return; }
    setOpen(true); if (ad) api('/events', { method: 'POST', body: { adId: ad.id, type: 'click' } }).catch(() => {});
    try { const [d, s] = await Promise.all([api('/businesses/' + b.id), api('/businesses/' + b.id + '/social')]); setDetail({ d, s }); } catch (e: any) { toast(e.message); }
  }
  async function wa() { try { const j = await api('/whatsapp/' + b.id + (ad ? '?adId=' + ad.id : '')); window.open(j.url, '_blank', 'noopener'); } catch (e: any) { toast(e.message); } }
  const glow = (e: PointerEvent<HTMLElement>) => { const el = e.currentTarget, r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; el.style.setProperty('--mx', x + 'px'); el.style.setProperty('--my', y + 'px'); el.style.setProperty('--tx', ((x / r.width - 0.5) * 5).toFixed(2) + 'deg'); el.style.setProperty('--ty', ((y / r.height - 0.5) * -5).toFixed(2) + 'deg'); };
  const reset = (e: PointerEvent<HTMLElement>) => { e.currentTarget.style.setProperty('--tx', '0deg'); e.currentTarget.style.setProperty('--ty', '0deg'); };
  return (
    <article className={`card reveal${ad ? ' ad' : ''}`} style={{ '--i': i } as CSSProperties} onPointerMove={glow} onPointerLeave={reset}>
      {ad ? <span className="tag">Sponsored</span> : b.demo ? <span className="tag demo">Demo</span> : null}
      <div className="top"><Logo b={b} /><div><h3><a className="biz-link" href={`/b/${b.id}`}>{b.name}</a></h3><div className="meta">{b.category} in {b.city}</div></div></div>
      <div>{ad ? <><b>{ad.headline}</b><br />{ad.body}</> : b.about}</div>
      {open && <div className="detail">
        {!detail ? 'Loading…' : <>
          <b>Products and services</b>
          <div className="chips">{detail.d.products.length ? detail.d.products.map((p: any) => <span className="chip" key={p.id}>{p.name} {p.price}</span>) : <span className="meta">None listed yet</span>}</div>
          {Object.entries<any>(detail.s).map(([p, v]) => <div key={p}>
            <p className="meta" style={{ margin: '8px 0 0' }}><b>{p}</b>{v.account ? ' · ' + v.account.name : ''}{v.account?.subscribers ? ` · ${v.account.subscribers} subscribers` : ''}</p>
            {v.error ? <p className="meta">{v.error}</p> : <>
              {!!v.collections?.length && <div className="chips">{v.collections.map((c: any) => <a className="chip" key={c.id} href={c.url} target="_blank" rel="noopener noreferrer">{c.name}</a>)}</div>}
              <div className="feed">{v.items.map((it: any) => <a key={it.id} href={it.url} target="_blank" rel="noopener noreferrer">{it.image ? <img src={it.image} alt={it.title} loading="lazy" /> : it.title}</a>)}</div></>}
          </div>)}</>}
      </div>}
      <div className="row">
        <button className="btn alt" onClick={view}>{open ? 'Hide' : 'View'}</button>
        <button className="btn alt" aria-pressed={isSaved} onClick={() => { if (me.user) toggleSave(b.id); else { sessionStorage.setItem('jb_pending_save', String(b.id)); go('saved'); } }}>{isSaved ? '♥ Saved' : '♡ Save'}</button>
        <button className="btn wa" onClick={wa}>WhatsApp</button>
      </div>
    </article>);
}
