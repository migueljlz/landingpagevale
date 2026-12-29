"use client";
import { useState } from "react";
import { Count, Donut, LineChart, Meter, Reveal, Seg, Spark, fmtDay, num, pctOf } from "./AdminCharts";

// Colores revisados para daltonismo sobre el fondo oscuro del panel
const KIND = {
  telegram: { label: "Telegram", color: "#1f9bdb" },
  patreon: { label: "Patreon", color: "#ff5c45" },
  fanvue: { label: "Fanvue", color: "#17ab78" },
  instagram: { label: "Instagram", color: "#c24fd0" },
  tiktok: { label: "TikTok", color: "#0fa3a3" },
  folder: { label: "Carpetas", color: "#c98a12" },
};
const KINDS = Object.entries(KIND);
const allClicks = (c) => KINDS.reduce((s, [k]) => s + c[k], 0);

// "Nuevos seguidores" = toques en el botón de Telegram de cada chica (Telegram no avisa quién se queda en el canal)
const METRICS = {
  views: { label: "Visitas", icon: "👀", color: "#ff4f8b", hint: "Páginas vistas, sin bots ni admin", day: (d) => d.views, of: (p) => p.views },
  visitors: { label: "Personas", icon: "🙋", color: "#9b7bf5", hint: "Visitantes únicos", day: (d) => d.visitors, of: (p) => p.visitors },
  followers: { label: "Nuevos seguidores", icon: "💙", color: "#1f9bdb", hint: "Personas que tocaron el botón para ir al canal de Telegram", day: (d) => d.clicks.telegram, of: (p) => p.byKind.telegram },
  clicks: { label: "Clics en total", icon: "👆", color: "#a3b1d1", hint: "Telegram, Patreon, Fanvue, TikTok, Instagram y carpetas", day: (d) => allClicks(d.clicks), of: (p) => p.clicks },
};
const PERIODS = [["today", "Hoy"], ["yesterday", "Ayer"], ["week", "7 días"]];
const BEFORE = { today: "ayer completo", yesterday: "un día antes", week: "semana anterior" };

// Cambio frente al periodo anterior: ▲ 12% / ▼ 5%
function Delta({ now, before, name }) {
  const pct = before ? Math.round(((now - before) / before) * 100) : null;
  const dir = pct === null ? (now ? "up" : "") : pct > 0 ? "up" : pct < 0 ? "down" : "";
  const text = pct === null ? (now ? "nuevo" : "—") : pct === 0 ? "= igual" : `${pct > 0 ? "▲" : "▼"} ${Math.abs(pct)}%`;
  return <p className="delta"><b className={dir}>{text}</b> {name}: {num(before)}</p>;
}

function Rank({ title, rows, unit, color, empty }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Reveal className="panel">
      <h3 className="stats-h">{title}</h3>
      {rows.length === 0 ? <p className="stats-empty">{empty}</p> : (
        <div className="rank">
          {rows.map((r, i) => (
            <div key={r.id} className="rank-row">
              <span className="rank-n">{i + 1}</span>
              {r.image ? <img src={r.image} alt="" loading="lazy" /> : <span className="rank-img" />}
              <div className="rank-main">
                <div className="rank-name"><span>{r.name}</span><Kind kind={r.kind} /></div>
                <Meter value={r.count} max={max} color={color || KIND[r.kind]?.color} delay={i * 60} />
              </div>
              <b>{num(r.count)} <small>{unit}</small></b>
            </div>
          ))}
        </div>
      )}
    </Reveal>
  );
}

const Kind = ({ kind }) => <em className="kind"><i style={{ background: KIND[kind]?.color }} />{KIND[kind]?.label}</em>;

// Los 3 perfiles con más clics; la altura de cada columna es proporcional a sus clics
function Podium({ rows }) {
  const max = Math.max(1, rows[0].count);
  return (
    <div className="podium">
      {[1, 0, 2].filter((i) => rows[i]).map((i) => {
        const r = rows[i];
        return (
          <div key={r.id} className={`pod pod-${i + 1}`}>
            <div className="pod-photo">
              {i === 0 && <span className="crown" aria-hidden="true">👑</span>}
              {r.image ? <img src={r.image} alt="" /> : <span className="rank-img" />}
            </div>
            <strong>{r.name}</strong>
            <Kind kind={r.kind} />
            <div className="pod-col" style={{ height: Math.max(40, (r.count / max) * 130), animationDelay: `${[240, 120, 0][i]}ms` }}>
              <b>{num(r.count)}</b><small>{i + 1}º</small>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Overview({ s, totalFollowers }) {
  const [period, setPeriod] = useState("today");
  const [metric, setMetric] = useState("views");
  const now = s[period];
  const dayBefore = s.perDay.at(-3); // el día antes de ayer
  const before = { today: s.yesterday, week: s.prevWeek, yesterday: { ...dayBefore, clicks: allClicks(dayBefore.clicks), byKind: dayBefore.clicks } }[period];
  const m = METRICS[metric];
  const noData = s.perDay.every((d) => !d.views && !d.visitors);

  return (
    <div className="stack">
      <div className="bar-head">
        <div><h2>¿Cómo va el sitio?</h2><small>Hora de México · sin bots ni admin</small></div>
        <Seg label="Periodo" options={PERIODS} value={period} onChange={setPeriod} />
      </div>
      {noData && <div className="warn" style={{ margin: 0 }}>Aún no hay visitas en los últimos 14 días. Los números se irán llenando solos.</div>}

      <div className="kpis">
        {Object.entries(METRICS).map(([k, x], i) => (
          <button key={k} type="button" className={`kpi ${metric === k ? "on" : ""}`} aria-pressed={metric === k} title={x.hint}
            style={{ "--c": x.color, animationDelay: `${i * 70}ms` }} onClick={() => setMetric(k)}>
            <span className="kpi-label">{x.icon} {x.label}</span>
            <strong><Count value={x.of(now)} /></strong>
            <Delta now={x.of(now)} before={x.of(before)} name={BEFORE[period]} />
            <Spark values={s.perDay.map(x.day)} color={x.color} />
          </button>
        ))}
      </div>

      <Reveal className="panel">
        <div className="bar-head">
          <div><h3>{m.label} · últimos 14 días</h3><small>{m.hint}{metric === "followers" ? ` · ${num(totalFollowers)} desde siempre` : ""}</small></div>
          <Seg label="Qué ver en la gráfica" options={Object.entries(METRICS).map(([k, x]) => [k, x.label])} value={metric} onChange={setMetric} />
        </div>
        <LineChart
          rows={s.perDay.map((d) => ({ date: d.date, value: m.day(d), clicks: d.clicks }))} color={m.color} label={m.label}
          detail={metric === "clicks" ? (r) => KINDS.map(([k, x]) => <span key={k}><i style={{ background: x.color }} />{x.label} <em>{num(r.clicks[k])}</em></span>) : undefined}
        />
        <details className="as-table">
          <summary>Ver los números en tabla</summary>
          <div className="scroll-x">
            <table className="stats-table">
              <thead><tr><th>Día</th>{Object.values(METRICS).map((x) => <th key={x.label}>{x.label}</th>)}</tr></thead>
              <tbody>
                {[...s.perDay].reverse().map((d) => (
                  <tr key={d.date}><td>{fmtDay(d.date)}</td>{Object.values(METRICS).map((x) => <td key={x.label}>{num(x.day(d))}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Reveal>

      <div className="stats-grid">
        <Reveal className="panel">
          <h3 className="stats-h">🏆 Podio de la semana</h3>
          {s.topClicks.length === 0 ? <p className="stats-empty">Aún no hay clics esta semana.</p> : <Podium rows={s.topClicks.slice(0, 3)} />}
        </Reveal>
        <Reveal className="panel">
          <h3 className="stats-h">🎯 A dónde se van · {PERIODS.find(([k]) => k === period)[1].toLowerCase()}</h3>
          <Donut key={period} unit="clics" parts={KINDS.map(([id, x]) => ({ id, ...x, value: now.byKind[id] }))} />
        </Reveal>
        <Rank title="🔥 Perfiles con más clics · 7 días" rows={s.topClicks} unit="clics" empty="Aún no hay clics esta semana." />
        <Rank title="👀 Fichas más vistas · 7 días" rows={s.topViews} unit="vistas" color={METRICS.views.color} empty="Aún no hay visitas a fichas." />
      </div>
    </div>
  );
}

const DEVICES = [["mobile", "📱 Teléfono o tablet", "#ff4f8b"], ["desktop", "💻 Computadora", "#3b82f6"]];

// Lista de países o ciudades con su porcentaje del total de personas
function Places({ title, rows, total }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, 6);
  return (
    <Reveal className="panel">
      <h3 className="stats-h">{title}</h3>
      {rows.length === 0 ? <p className="stats-empty">Sin datos todavía.</p> : (
        <div className="rank">
          {shown.map((r, i) => (
            <div key={r.id} className="rank-row">
              <span className="place-flag">{r.flag || "🌐"}</span>
              <div className="rank-main">
                <div className="rank-name"><span>{r.name}</span></div>
                <Meter value={r.count} max={total} color="var(--accent)" delay={i * 60} />
              </div>
              <b>{num(r.count)} <small>{pctOf(r.count, total)}%</small></b>
            </div>
          ))}
        </div>
      )}
      {rows.length > 6 && <button className="linklike" style={{ marginTop: 12 }} onClick={() => setAll(!all)}>{all ? "Ver menos" : `Ver ${rows.length - 6} más`}</button>}
    </Reveal>
  );
}

// De dónde viene el público y qué aparato usa
export function Audience({ audience }) {
  const [period, setPeriod] = useState("today");
  const a = audience[period];
  const total = a.mobile + a.desktop;
  return (
    <div className="stack">
      <div className="bar-head">
        <div><h2>Tu público</h2><small>Quién te visita y desde dónde</small></div>
        <Seg label="Periodo" options={PERIODS} value={period} onChange={setPeriod} />
      </div>
      {total === 0 ? <div className="panel"><p className="stats-empty">Aún no hay datos de este periodo.</p></div> : (
        <div key={period} className="stack">
          <Reveal className="panel">
            <h3 className="stats-h">Aparato</h3>
            <div className="devices">
              {DEVICES.map(([k, label]) => (
                <div key={k}><strong><Count value={pctOf(a[k], total)} suffix="%" /></strong><span>{label} · {num(a[k])}</span></div>
              ))}
            </div>
            <div className="split-bar">
              {DEVICES.map(([k, , color]) => a[k] > 0 && <div key={k} style={{ flexGrow: a[k], background: color }} />)}
            </div>
          </Reveal>
          <div className="stats-grid">
            <Places title="🌎 Países" rows={a.countries} total={total} />
            <Places title="🏙️ Ciudades (top 10)" rows={a.cities} total={total} />
          </div>
        </div>
      )}
      <p className="stats-empty">
        Personas, contadas una vez por día{period === "week" ? " (quien entra varios días suma uno por cada día)" : ""}. La ciudad es aproximada: con datos móviles o VPN puede salir otra.
      </p>
    </div>
  );
}

export function FolderStats({ folders }) {
  if (!folders.length) return null;
  const max = Math.max(...folders.map((f) => f.week));
  return (
    <Reveal className="panel" style={{ marginBottom: 22 }}>
      <h3 className="stats-h">💞 Clics en «¿Las quieres a todas?»</h3>
      <div className="scroll-x">
        <table className="stats-table">
          <thead><tr><th>Carpeta</th><th>Hoy</th><th>Ayer</th><th>7 días</th><th>14 días</th></tr></thead>
          <tbody>
            {folders.map((f, i) => (
              <tr key={f.id}>
                <td>📁 {f.name}<Meter value={f.week} max={max} color={KIND.folder.color} delay={i * 60} /></td>
                <td>{num(f.today)}</td><td>{num(f.yesterday)}</td><td><b>{num(f.week)}</b></td><td>{num(f.twoWeeks)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Reveal>
  );
}
