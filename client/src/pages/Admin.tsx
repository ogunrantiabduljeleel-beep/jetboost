import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api'; import { useApp } from '../lib/ctx'; import AuthForm from '../components/AuthForm';
const REASONS: Record<string, string> = { spam: 'Spam or scam', fake: 'Fake or misleading', offensive: 'Offensive', wrong: 'Wrong information', other: 'Other' };
export default function Admin() {
  const { me, toast } = useApp(); const [reports, setReports] = useState<any[]>([]), [biz, setBiz] = useState<any[]>([]);
  const load = useCallback(async () => { if (!me.isAdmin) return; const [r, b] = await Promise.all([api('/admin/reports'), api('/admin/businesses')]); setReports(r); setBiz(b); }, [me.isAdmin]);
  useEffect(() => { load().catch(e => toast(e.message)); }, [load]);
  if (!me.user) return <AuthForm msg="Sign in with the administrator account." />;
  if (!me.isAdmin) return <div className="empty">This page is for administrators.<br />Set ADMIN_EMAIL on the server to your account email.</div>;
  const act = (path: string, action: string, msg: string, confirmText?: string) => async () => { if (confirmText && !confirm(confirmText)) return; try { await api(path, { method: 'POST', body: { action } }); toast(msg); await load(); } catch (e: any) { toast(e.message); } };
  return (<><h1>Administration</h1>
    <div className="sec"><h2>Open reports</h2><span className="meta">{reports.length} waiting</span></div>
    {reports.length ? <div className="grid">{reports.map(r => <div className="card" key={r.id}><b><a className="biz-link" href={`/b/${r.business.id}`} target="_blank" rel="noopener noreferrer">{r.business.name}</a></b><div className="meta">{r.business.city} · {REASONS[r.reason] || r.reason}</div>
      {r.details && <p style={{ margin: 0 }}>{r.details}</p>}{r.contact && <div className="meta">Contact: {r.contact}</div>}
      <div className="row"><button className="btn" onClick={act('/admin/reports/' + r.id, 'hide', 'Business hidden')}>Hide business</button><button className="btn alt" onClick={act('/admin/reports/' + r.id, 'dismiss', 'Report dismissed')}>Dismiss</button></div></div>)}</div> : <div className="empty">No open reports.</div>}
    <div className="sec"><h2>All businesses</h2><span className="meta">{biz.length} shown</span></div>
    <div className="tw"><table><thead><tr><th>Business</th><th>Owner</th><th>Status</th><th>Reports</th><th></th></tr></thead><tbody>
      {biz.map(b => <tr key={b.id}><td><a className="biz-link" href={`/b/${b.id}`} target="_blank" rel="noopener noreferrer">{b.name}</a><div className="meta">{b.city}{b.demo ? ' · demo' : ''}</div></td><td>{b.user.email}</td><td><span className={`st ${b.hidden ? 'draft' : 'active'}`}>{b.hidden ? 'hidden' : 'visible'}</span></td><td>{b._count.reports}</td>
        <td><div className="row" style={{ margin: 0, padding: 0 }}><button className="btn alt" onClick={act('/admin/businesses/' + b.id, b.hidden ? 'unhide' : 'hide', b.hidden ? 'Business is visible again' : 'Business hidden')}>{b.hidden ? 'Unhide' : 'Hide'}</button>
          <button className="btn alt" onClick={act('/admin/businesses/' + b.id, 'delete', 'Business deleted', `Delete "${b.name}" and all its data? This cannot be undone.`)}>Delete</button></div></td></tr>)}</tbody></table></div></>);
}
