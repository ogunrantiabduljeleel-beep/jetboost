import { useEffect, useState, type CSSProperties } from 'react';
export const hue = (s: string) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
export function Mark() {
  return (<svg className="mark" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="jg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2a2f8f" /><stop offset=".6" stopColor="#6a2fa0" /><stop offset="1" stopColor="#d6336c" /></linearGradient></defs>
    <rect width="48" height="48" rx="13" fill="url(#jg)" /><path className="t" d="M9 33l7-3" stroke="#ffb400" strokeWidth="2.6" strokeLinecap="round" fill="none" /><path className="t t2" d="M12 39l7-3" stroke="#ffb400" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    <path className="jet" d="M37 11 12 22.5l9.5 3.5L25 36z" fill="#fff" /></svg>);
}
export function Logo({ b }: { b: any }) {
  return b.logo ? <img className="logoimg" src={b.logo} alt="" /> : <div className="logoimg" style={{ '--h': hue(b.name) } as CSSProperties}>{(b.name || '?')[0]}</div>;
}
export function CountUp({ n }: { n: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(n); return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const p = Math.min(1, (t - t0) / 1000); setV(Math.round(n * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [n]);
  return <>{v.toLocaleString()}</>;
}
export const Skeleton = () => <div className="grid">{[0, 1, 2].map(i => <div key={i} className="sk" />)}</div>;
