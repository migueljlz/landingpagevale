"use client";
// Piezas de las gráficas del admin: número que cuenta, líneas, dona y barras. Sin librerías.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { calm } from "./motion";

export const num = (n) => n.toLocaleString("es-MX");
export const pctOf = (n, total) => (total ? Math.round((n / total) * 100) : 0);
export const fmtDay = (iso, opts = { weekday: "short", day: "numeric" }) => new Date(`${iso}T12:00:00`).toLocaleDateString("es", opts);

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

// Número que sube (o baja) hasta su valor
export function Count({ value, suffix = "" }) {
  const ref = useRef(null);
  const from = useRef(0);
  useBeforePaint(() => {
    const el = ref.current, start = from.current;
    const show = (v) => { from.current = v; el.textContent = num(v) + suffix; };
    if (calm() || start === value) return show(value);
    let raf, t0;
    const step = (t) => {
      t0 ??= t;
      const k = Math.min(1, (t - t0) / 900);
      show(Math.round(start + (value - start) * (1 - (1 - k) ** 4)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    show(start);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, suffix]);
  return <span ref={ref} suppressHydrationWarning>{num(value) + suffix}</span>;
}

// Las barras y líneas esperan a estar a la vista para animarse (los textos siempre se ven)
export function Reveal({ className = "", children, ...rest }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`${className} ${seen ? "" : "waiting"}`} {...rest}>{children}</div>;
}

// Curva suave que nunca se pasa de los puntos (no inventa picos ni baja de cero)
function smooth(pts) {
  if (pts.length < 2) return "";
  const slope = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0]));
  const tan = pts.map((_, i) => {
    const a = slope[i - 1], b = slope[i];
    if (a === undefined) return b;
    if (b === undefined) return a;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return pts.slice(1).reduce((d, [x, y], i) => {
    const [x0, y0] = pts[i], h = (x - x0) / 3;
    return `${d}C${x0 + h},${y0 + tan[i] * h} ${x - h},${y - tan[i + 1] * h} ${x},${y}`;
  }, `M${pts[0]}`);
}

// Tope redondo para el eje, siempre divisible en 4 partes enteras
function niceMax(v) {
  const raw = Math.max(1, v / 4), mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw && Number.isInteger(s)) * 4;
}

export function Spark({ values, color }) {
  const max = Math.max(1, ...values);
  const line = smooth(values.map((v, i) => [(i / (values.length - 1)) * 200, 41 - (v / max) * 36]));
  return (
    <svg className="spark" viewBox="0 0 200 44" preserveAspectRatio="none" aria-hidden="true">
      <path className="area" d={`${line}L200,44L0,44Z`} fill={color} />
      <path className="line" d={line} pathLength="1" stroke={color} />
    </svg>
  );
}

const H = 270, TOP = 26, BOTTOM = 30, LEFT = 46, RIGHT = 18;

// Línea de los últimos días, con guía y detalle al pasar el dedo, el mouse o las flechas del teclado
export function LineChart({ rows, color, label, detail }) {
  const box = useRef(null);
  const [w, setW] = useState(900);
  const [on, setOn] = useState(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => { if (e.contentRect.width) setW(e.contentRect.width); });
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const top = niceMax(Math.max(...rows.map((r) => r.value)));
  const base = H - BOTTOM, last = rows.length - 1;
  const x = (i) => LEFT + (i / last) * (w - LEFT - RIGHT);
  const y = (v) => base - (v / top) * (base - TOP);
  const pts = rows.map((r, i) => [x(i), y(r.value)]);
  const line = smooth(pts);
  const every = w < 560 ? 3 : w < 820 ? 2 : 1;
  const row = on === null ? null : rows[on];

  const point = (e) => {
    const px = e.clientX - box.current.getBoundingClientRect().left;
    setOn(Math.max(0, Math.min(last, Math.round(((px - LEFT) / (w - LEFT - RIGHT)) * last))));
  };
  const keys = (e) => {
    const to = { ArrowLeft: (on ?? last + 1) - 1, ArrowRight: (on ?? last - 1) + 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setOn(Math.max(0, Math.min(last, to)));
  };

  return (
    <div
      ref={box} className="linechart" tabIndex={0} role="group"
      aria-label={`${label}, últimos ${rows.length} días. Usa las flechas para ver cada día.`}
      onPointerMove={point} onPointerDown={point} onPointerLeave={() => setOn(null)}
      onKeyDown={keys} onBlur={() => setOn(null)}
    >
      <svg width={w} height={H} aria-hidden="true">
        <defs>
          <linearGradient id="lc-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity=".34" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((t) => (
          <g key={t}>
            <line className="grid-l" x1={LEFT} x2={w - RIGHT} y1={y((top / 4) * t)} y2={y((top / 4) * t)} />
            <text className="tick" x={LEFT - 10} y={y((top / 4) * t) + 4} textAnchor="end">{num((top / 4) * t)}</text>
          </g>
        ))}
        {rows.map((r, i) => (last - i) % every === 0 && (
          <text key={r.date} className="tick" x={x(i)} y={H - 8} textAnchor={i === last ? "end" : "middle"} dx={i === last ? RIGHT - 2 : 0}>
            {i === last ? "Hoy" : fmtDay(r.date)}
          </text>
        ))}
        <g key={label}>
          <path className="area" d={`${line}L${x(last)},${base}L${x(0)},${base}Z`} fill="url(#lc-fill)" />
          <path className="line" d={line} pathLength="1" stroke={color} />
        </g>
        {row && <line className="cross" x1={x(on)} x2={x(on)} y1={TOP} y2={base} />}
        <circle className="pulse" cx={pts[last][0]} cy={pts[last][1]} r="5" fill={color} />
        <circle className="dot" cx={pts[on ?? last][0]} cy={pts[on ?? last][1]} r="6" fill={color} />
      </svg>
      {row && (
        <div className="tip" role="status" style={{ left: Math.max(86, Math.min(w - 86, x(on))), top: Math.max(0, pts[on][1] - 14), "--ty": pts[on][1] > 130 ? "-100%" : "28px" }}>
          <small>{fmtDay(row.date, { weekday: "long", day: "numeric", month: "short" })}</small>
          <b>{num(row.value)}</b>
          {detail?.(row)}
        </div>
      )}
    </div>
  );
}

// Dona de partes de un total. Al señalar una parte, el centro muestra su número.
export function Donut({ parts, unit }) {
  const [on, setOn] = useState(null);
  const total = parts.reduce((s, p) => s + p.value, 0);
  const gap = parts.filter((p) => p.value).length > 1 ? 1 : 0;
  let at = 0;
  const arcs = parts.map((p) => {
    const size = total ? (p.value / total) * 100 : 0, start = at;
    at += size;
    return { ...p, size, start };
  });
  const cur = arcs.find((p) => p.id === on);
  return (
    <div className="donut-wrap">
      <div className="donut">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="48" className="donut-track" />
          {arcs.filter((p) => p.value).map((p) => (
            <circle
              key={p.id} cx="60" cy="60" r="48" pathLength="100" className={`donut-arc ${on && on !== p.id ? "dim" : ""}`} stroke={p.color}
              style={{ strokeDasharray: `${Math.max(0.6, p.size - gap)} 100`, "--turn": `${p.start * 3.6 - 90}deg` }}
              onPointerEnter={() => setOn(p.id)} onPointerLeave={() => setOn(null)}
            />
          ))}
        </svg>
        <div className="donut-mid">
          <b><Count value={cur ? cur.value : total} /></b>
          <small>{cur ? cur.label : unit}</small>
        </div>
      </div>
      <ul className="donut-legend">
        {arcs.map((p) => (
          <li key={p.id} className={on === p.id ? "on" : ""} onPointerEnter={() => setOn(p.id)} onPointerLeave={() => setOn(null)}>
            <i style={{ background: p.color }} /><span>{p.label}</span><b>{num(p.value)}</b><small>{pctOf(p.value, total)}%</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Meter({ value, max, color, delay = 0 }) {
  return <div className="meter"><div style={{ width: `${(value / Math.max(1, max)) * 100}%`, background: color, animationDelay: `${delay}ms` }} /></div>;
}

export function Seg({ options, value, onChange, label }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} className={value === k ? "on" : ""} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  );
}
