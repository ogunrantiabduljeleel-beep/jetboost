import { useEffect, useState } from 'react';
import { api } from '../lib/api'; import { useApp } from '../lib/ctx'; import AuthForm from '../components/AuthForm'; import { CountUp } from '../components/ui'; import BizSwitch from '../components/BizSwitch';
const Table = ({ head, rows }: { head: string[]; rows: any[][] }) => <table><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.length ? rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>) : <tr><td colSpan={head.length} className="meta">Nothing to show.</td></tr>}</tbody></table>;
function Trend({ daily }: { daily: any[] }) {
  const mx = Math.max(1, ...daily.map(x => x.impressions));
  return (<><div className="sec"><h2>Last 14 days</h2><span className="meta"><i className="lg ti" /> Impressions <i className="lg tc" /> Clicks</span></div>
    <div className="trend" role="img" aria-label="Impressions and clicks over the last 14 days">{daily.map((x, i) => <div className="tcol" key={x.date} title={`${x.date}: ${x.impressions} impressions, ${x.clicks} clicks, ${x.enquiries} enquiries`}>
      <div className="tbars"><i className="ti" style={{ height: `${Math.max(x.impressions ? 3 : 0, x.impressions / mx * 100)}%`, animationDelay: `${i * 40}ms` }} /><i className="tc" style={{ height: `${Math.max(x.clicks ? 3 : 0, x.clicks / mx * 100)}%`, animationDelay: `${i * 40 + 120}ms` }} /></div><span>{x.date.slice(8)}</span></div>)}</div></>);
}
export default function Insights() {
  const { me, toast } = useApp(); const [d, setD] = useState<any>(null), [on, setOn] = useState<Record<string, boolean>>({}), [cfg, setCfg] = useState<Record<string, boolean>>({}), [m, setM] = useState<any>({ acc: [], pages: [] }), [g, setG] = useState<any[]>([]);
  const [ma, setMa] = useState(''), [gc, setGc] = useState(''), [out, setOut] = useState<any>(null), [mf, setMf] = useState({ pageId: '', name: 'JetBoost campaign', headline: '', message: '', link: '', dailyBudget: '5', country: 'NG' }), [gf, setGf] = useState({ name: 'JetBoost campaign', dailyBudget: '5' });
  useEffect(() => {
    if (!me.business) return; (async () => {
      try {
        const [an, ints] = await Promise.all([api('/analytics'), api('/integrations')]); setD(an);
        const c = Object.fromEntries(ints.map((i: any) => [i.id, i.connected && i.configured])); setOn(c); setCfg(Object.fromEntries(ints.map((i: any) => [i.id, i.configured]))); const L = (p: Promise<any>) => p.catch(() => []);
        if (c.metaads) { const [acc, pages] = await Promise.all([L(api('/marketing/meta/accounts')), L(api('/marketing/meta/pages'))]); setM({ acc, pages }); setMa(acc[0]?.id ?? ''); setMf(f => ({ ...f, pageId: pages[0]?.id ?? '', name: an.ads[0]?.headline ?? f.name, headline: (an.ads[0]?.headline ?? '').slice(0, 40) })); }
        if (c.googleads) { const acc = await L(api('/marketing/google/accounts')); setG(acc); setGc(acc[0]?.id ?? ''); }
      } catch (e: any) { toast(e.message); }
    })();
  }, [me.business?.id]);
  const act = (fn: () => Promise<any>) => async () => { try { setOut(await fn()); } catch (e: any) { toast(e.message); } };
  if (!me.user) return <AuthForm msg="Sign in to see ad performance." />;
  if (!me.business) return <div className="empty">Register your business in the Vendor studio first.</div>;
  if (!d) return null;
  const T = (k: string) => d.ads.reduce((s: number, a: any) => s + a[k], 0), ctr = T('impressions') ? (T('clicks') / T('impressions') * 100).toFixed(1) + '%' : '0%', mx = Math.max(1, ...d.ads.map((x: any) => x.impressions));
  const kp: [string, any][] = [['Impressions', <CountUp n={T('impressions')} />], ['Clicks', <CountUp n={T('clicks')} />], ['Click rate', ctr], ['Enquiries', <CountUp n={d.totals.enquiries} />], ['Profile views', <CountUp n={d.totals.views} />], ['Saves', <CountUp n={d.totals.saves} />]];
  const mset = (k: string) => (e: any) => setMf({ ...mf, [k]: e.target.value });
  const showMeta = async (kind: 'campaigns' | 'insights') => { const j = await api(`/marketing/meta/${kind}?account=${encodeURIComponent(ma)}`); const rows = j.data || [];
    return kind === 'campaigns' ? <Table head={['Campaign', 'Objective', 'Status', '']} rows={rows.map((c: any) => [c.name, c.objective, c.effective_status || c.status, <button className="btn alt" onClick={act(async () => { await api('/marketing/meta/status', { method: 'POST', body: { id: c.id, status: c.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' } }); toast('Updated'); return showMeta('campaigns'); })}>{c.status === 'ACTIVE' ? 'Pause' : 'Resume'}</button>])} />
      : <Table head={['Campaign', 'Impressions', 'Clicks', 'Reach', 'Spend']} rows={rows.map((c: any) => [c.campaign_name, c.impressions, c.clicks, c.reach, c.spend])} />; };
  const showGoogle = async () => { const j = await api('/marketing/google/report?customer=' + encodeURIComponent(gc));
    return <Table head={['Campaign', 'Status', 'Impressions', 'Clicks', 'Cost', '']} rows={(j.results || []).map((x: any) => [x.campaign.name, x.campaign.status, x.metrics.impressions || 0, x.metrics.clicks || 0, (Number(x.metrics.costMicros || 0) / 1e6).toFixed(2), <button className="btn alt" onClick={act(async () => { await api('/marketing/google/status', { method: 'POST', body: { customer: gc, campaignId: x.campaign.id, status: x.campaign.status === 'ENABLED' ? 'PAUSED' : 'ENABLED' } }); toast('Updated'); return showGoogle(); })}>{x.campaign.status === 'ENABLED' ? 'Pause' : 'Enable'}</button>])} />; };
  return (<><h1>How your ads are doing</h1><BizSwitch />
    <div className="kpis">{kp.map(([l, v]) => <div className="kpi" key={l}><b>{v}</b>{l}</div>)}</div>
    {d.daily && <Trend daily={d.daily} />}
    <div className="sec"><h2>Your ads</h2></div>
    <div className="tw"><Table head={['Ad', 'Target', 'Status', 'Impr.', 'Clicks', 'Enquiries']} rows={d.ads.map((a: any) => [a.headline, `${a.category}, ${a.city}`, a.status, <>{a.impressions}<i className="bar2"><s style={{ width: Math.round(a.impressions / mx * 100) + '%' }} /></i></>, a.clicks, a.enquiries])} /></div>
    <h2 style={{ marginTop: 28 }}>Platform campaigns</h2><p className="sub">Already advertise on Meta (Facebook and Instagram) or Google? Connect your own ad account in the Vendor studio to see results, and pause or resume campaigns here without leaving JetBoost. New campaigns are created paused, so nothing spends until you resume them.</p>
    <div className="two">
      <div className="card"><b>Meta Marketing API</b>{on.metaads ? <>
        <select className="full" aria-label="Ad account" value={ma} onChange={e => setMa(e.target.value)}>{m.acc.map((a: any) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}</select>
        <div className="row"><button className="btn alt" onClick={act(() => showMeta('campaigns'))}>Campaigns</button><button className="btn alt" onClick={act(() => showMeta('insights'))}>Last 30 days</button></div>
        <details><summary>Launch a paused campaign</summary>
          <label>Facebook Page</label><select className="full" value={mf.pageId} onChange={mset('pageId')}>{m.pages.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <label>Campaign name</label><input className="full" value={mf.name} onChange={mset('name')} /><label>Ad headline</label><input className="full" maxLength={40} value={mf.headline} onChange={mset('headline')} />
          <label>Ad text</label><textarea rows={2} value={mf.message} onChange={mset('message')} /><label>Destination link (https)</label><input className="full" type="url" placeholder="https://" value={mf.link} onChange={mset('link')} />
          <label>Daily budget (account currency)</label><input className="full" type="number" min={1} value={mf.dailyBudget} onChange={mset('dailyBudget')} /><label>Country code</label><input className="full" maxLength={2} value={mf.country} onChange={mset('country')} />
          <button className="btn" style={{ marginTop: 10 }} onClick={act(async () => { const j = await api('/marketing/meta/launch', { method: 'POST', body: { ...mf, account: ma } }); toast('Campaign created (paused)'); return <pre>{JSON.stringify(j, null, 2)}</pre>; })}>Create campaign (paused)</button></details></>
        : <p className="meta">{cfg.metaads ? 'Connect your Meta ad account in the Vendor studio to use this.' : 'Coming soon. Meta Ads is not set up on JetBoost yet.'}</p>}</div>
      <div className="card"><b>Google Ads API</b>{on.googleads ? <>
        <select className="full" aria-label="Customer" value={gc} onChange={e => setGc(e.target.value)}>{g.map(a => <option key={a.id} value={a.id}>{a.name || 'Account'} ({a.id})</option>)}</select>
        <div className="row"><button className="btn alt" onClick={act(showGoogle)}>Campaigns, last 30 days</button></div>
        <details><summary>Create a paused Search campaign</summary><label>Name</label><input className="full" value={gf.name} onChange={e => setGf({ ...gf, name: e.target.value })} />
          <label>Daily budget (account currency)</label><input className="full" type="number" min={1} value={gf.dailyBudget} onChange={e => setGf({ ...gf, dailyBudget: e.target.value })} />
          <button className="btn" style={{ marginTop: 10 }} onClick={act(async () => { await api('/marketing/google/campaigns', { method: 'POST', body: { customer: gc, ...gf } }); toast('Campaign created (paused)'); return showGoogle(); })}>Create (paused)</button></details></>
        : <p className="meta">{cfg.googleads ? 'Connect your Google Ads account in the Vendor studio to use this.' : 'Coming soon. Google Ads needs approval from Google first.'}</p>}</div></div>
    <div className="tw" style={{ marginTop: 16 }}>{out}</div></>);
}
