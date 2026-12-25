import { useEffect, useState, type CSSProperties } from 'react';
export const hue = (s: string) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
export function Mark() {
  return (<svg className="mark" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="jg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0b1530" /><stop offset="1" stopColor="#1d2d62" /></linearGradient></defs>
    <rect width="48" height="48" rx="13" fill="url(#jg)" /><path className="t" d="M9 33l7-3" stroke="#e6c872" strokeWidth="2.6" strokeLinecap="round" fill="none" /><path className="t t2" d="M12 39l7-3" stroke="#e6c872" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    <path className="jet" d="M37 11 12 22.5l9.5 3.5L25 36z" fill="#e6c872" /></svg>);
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

// Fades in every .reveal element as it scrolls into view, on any page, including cards that appear after data loads.
export function useRevealAll() {
  useEffect(() => {
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('shown'); io!.unobserve(e.target); } }), { threshold: 0.1, rootMargin: '0px 0px -4% 0px' }) : null;
    const scan = () => document.querySelectorAll('.reveal:not(.shown)').forEach(el => io ? io.observe(el) : el.classList.add('shown'));
    scan(); const mo = new MutationObserver(scan); mo.observe(document.getElementById('root')!, { childList: true, subtree: true });
    return () => { mo.disconnect(); io?.disconnect(); };
  }, []);
}
export function Rotator({ words }: { words: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const t = setInterval(() => setI(x => (x + 1) % words.length), 2600); return () => clearInterval(t); }, [words]);
  return <span className="rot"><span key={i} className="rot-w">{words[i]}</span></span>;
}
