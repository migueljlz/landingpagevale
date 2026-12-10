"use client";
import { useState } from "react";

const KIND = {
  telegram: { label: "Telegram", color: "#2aabee" },
  patreon: { label: "Patreon", color: "#ff5c45" },
  fanvue: { label: "Fanvue", color: "#1fc98e" },
  folder: { label: "Carpetas", color: "#a78bfa" },
};
const fmtDay = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("es", { weekday: "short", day: "numeric" });

// Cambio frente al periodo anterior: ▲ 12% / ▼ 5%
function Delta({ now, before }) {
  if (!before) return now ? <small className="delta up">nuevo</small> : null;
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) return <small className="delta">= igual</small>;
  return <small className={`delta ${pct > 0 ? "up" : "down"}`}>{pct > 0 ? "▲" : "▼"} {Math.abs(pct)}%</small>;
}

function Kpi({ value, label, now, before, hint }) {
  return (
    <div className="stat kpi" title={hint}>
      <b>{value.toLocaleString("es")}</b>
      <span>{label}</span>
      {before !== undefined && <Delta now={now ?? value} before={before} />}
    </div>
  );
}

function Rank({ title, rows, unit, empty }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="panel">
      <h3 className="stats-h">{title}</h3>
      {rows.length === 0 ? <p className="stats-empty">{empty}</p> : (
        <div className="rank">
          {rows.map((r, i) => (
            <div key={r.id} className="rank-row">
              <span className="rank-n">{i + 1}</span>
              {r.image ? <img src={r.image} alt="" /> : <span className="rank-img" />}
              <div className="rank-main">
                <div className="rank-name">
                  <span>{r.name}</span>
                  <i style={{ background: KIND[r.kind]?.color }}>{KIND[r.kind]?.label}</i>
                </div>
                <div className="rank-bar"><div style={{ width: `${(r.count / max) * 100}%`, background: KIND[r.kind]?.color }} /></div>
              </div>
              <b>{r.count} <small>{unit}</small></b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminStats({ s }) {
  const [metric, setMetric] = useState("views");
  const series = s.perDay.map((d) => ({
    ...d,
    value: metric === "views" ? d.views : metric === "visitors" ? d.visitors : d.clicks.telegram + d.clicks.patreon + d.clicks.fanvue + d.clicks.folder,
  }));
  const max = Math.max(1, ...series.map((d) => d.value));
  const noData = s.perDay.every((d) => !d.views && !d.visitors);

  return (
    <div style={{ marginBottom: 22 }}>
      <div className="panel" style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          <h2 style={{ fontSize: 19 }}>📊 Estadísticas</h2>
          <small style={{ color: "var(--muted)" }}>Hora de México · visitas sin bots ni admin</small>
        </div>
        {noData && (
          <div className="warn" style={{ marginBottom: 12 }}>
            Las visitas se empezaron a contar con esta versión: los números se irán llenando desde hoy. Los clics de Telegram, Patreon y Fanvue ya traen datos de días anteriores.
          </div>
        )}

        <p className="stats-label">Visitas al sitio (páginas vistas)</p>
        <div className="kpis">
          <Kpi value={s.today.views} label="Hoy" before={s.yesterday.views} hint="Comparado con ayer" />
          <Kpi value={s.yesterday.views} label="Ayer" />
          <Kpi value={s.week.views} label="Últimos 7 días" before={s.prevWeek.views} hint="Comparado con los 7 días anteriores" />
          <Kpi value={s.prevWeek.views} label="Semana anterior" />
        </div>

        <p className="stats-label">Visitantes únicos (personas)</p>
        <div className="kpis">
          <Kpi value={s.today.visitors} label="Hoy" before={s.yesterday.visitors} hint="Comparado con ayer" />
          <Kpi value={s.yesterday.visitors} label="Ayer" />
          <Kpi value={s.week.visitors} label="Últimos 7 días" before={s.prevWeek.visitors} hint="Comparado con los 7 días anteriores" />
          <Kpi value={s.prevWeek.visitors} label="Semana anterior" />
        </div>

        <p className="stats-label">Clics hacia los perfiles y carpetas</p>
        <div className="kpis">
          <Kpi value={s.today.clicks} label="Hoy" before={s.yesterday.clicks} hint="Comparado con ayer" />
          <Kpi value={s.yesterday.clicks} label="Ayer" />
          <Kpi value={s.week.clicks} label="Últimos 7 días" before={s.prevWeek.clicks} hint="Comparado con los 7 días anteriores" />
          <div className="stat kpi">
            <div className="split">
              {Object.entries(KIND).map(([k, { label, color }]) => (
                <div key={k}><i style={{ background: color }} />{label} <b>{s.week.byKind[k]}</b></div>
              ))}
            </div>
            <span>7 días por destino</span>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", margin: "18px 0 8px" }}>
          <p className="stats-label" style={{ margin: 0 }}>Últimos 14 días</p>
          <div className="seg">
            {[["views", "Visitas"], ["visitors", "Personas"], ["clicks", "Clics"]].map(([k, l]) => (
              <button key={k} className={metric === k ? "on" : ""} onClick={() => setMetric(k)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="chart">
          {series.map((d, i) => (
            <div key={d.date} className={`bar ${i === series.length - 1 ? "today" : ""}`} title={`${fmtDay(d.date)}: ${d.value}`}>
              <em>{d.value || ""}</em>
              <div style={{ height: `${(d.value / max) * 100}%` }} />
              <small>{fmtDay(d.date)}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="stats-grid">
        <Rank title="🔥 Perfiles con más clics · 7 días" rows={s.topClicks} unit="clics" empty="Aún no hay clics esta semana." />
        <Rank title="👀 Fichas más vistas · 7 días" rows={s.topViews} unit="vistas" empty="Aún no hay visitas a fichas: se cuentan desde esta versión." />
      </div>

      <div className="panel" style={{ marginTop: 14 }}>
        <h3 className="stats-h">💞 Carpetas «¿Las quieres a todas?»</h3>
        {s.folders.length === 0 ? <p className="stats-empty">No hay carpetas añadidas.</p> : (
          <table className="stats-table">
            <thead><tr><th>Carpeta</th><th>Hoy</th><th>Ayer</th><th>7 días</th><th>14 días</th></tr></thead>
            <tbody>
              {s.folders.map((f) => (
                <tr key={f.id}><td>📁 {f.name}</td><td>{f.today}</td><td>{f.yesterday}</td><td><b>{f.week}</b></td><td>{f.twoWeeks}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="stats-empty" style={{ marginTop: 8 }}>Clics en los botones de cada carpeta de la tarjeta de la galería (se cuentan desde esta versión).</p>
      </div>
    </div>
  );
}
