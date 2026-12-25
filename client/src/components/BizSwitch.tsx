import { useApp } from '../lib/ctx';
export default function BizSwitch({ onAdd }: { onAdd?: () => void }) {
  const { me, selectBusiness } = useApp();
  if (!me.businesses.length) return null;
  return (<div className="switch"><label htmlFor="bs">Business</label>
    <select id="bs" value={me.business?.id} onChange={e => selectBusiness(+e.target.value)}>{me.businesses.map(b => <option key={b.id} value={b.id}>{b.name} · {b.city}</option>)}</select>
    {onAdd && <button type="button" className="btn alt" onClick={onAdd}>+ Add another business</button>}</div>);
}
