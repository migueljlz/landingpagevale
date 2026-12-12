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

const PERIODS = [["today", "Hoy"], ["yesterday", "Ayer"], ["week", "7 días"]];
const DEVICES = [["mobile", "📱 Teléfono o tablet", "#ff4f8b"], ["desktop", "💻 Computadora", "#3b82f6"]];
const pctOf = (n, total) => (total ? Math.round((n / total) * 100) : 0);

// Lista de países o ciudades con su porcentaje del total de personas
function Places({ title, rows, total }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, 6);
  return (
    <div>
      <p className="stats-label">{title}</p>
      {rows.length === 0 ? <p className="stats-empty">Sin datos todavía.</p> : (
        <div className="rank">
          {shown.map((r) => (
            <div key={r.id} className="rank-row">
              <span className="place-flag">{r.flag || "🌐"}</span>
              <div className="rank-main">
                <div className="rank-name"><span>{r.name}</span></div>
                <div className="rank-bar"><div style={{ width: `${(r.count / total) * 100}%`, background: "var(--accent)" }} /></div>
              </div>
              <b>{r.count.toLocaleString("es")} <small>{pctOf(r.count, total)}%</small></b>
            </div>
          ))}
        </div>
      )}
      {rows.length > 6 && <button className="linklike" style={{ marginTop: 10 }} onClick={() => setAll(!all)}>{all ? "Ver menos" : `Ver ${rows.length - 6} más`}</button>}
    </div>
  );
}

// De dónde viene el público y qué aparato usa
function Audience({ audience }) {
  const [period, setPeriod] = useState("today");
  const a = audience[period];
  const total = a.mobile + a.desktop;
  return (
    <div className="panel" style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h3 className="stats-h" style={{ margin: 0 }}>🌎 Tu público</h3>
        <div className="seg">
          {PERIODS.map(([k, l]) => <button key={k} className={period === k ? "on" : ""} onClick={() => setPeriod(k)}>{l}</button>)}
        </div>
      </div>
      {total === 0 ? <p className="stats-empty" style={{ marginTop: 12 }}>Aún no hay datos de este periodo: el lugar y el aparato se cuentan desde esta versión.</p> : (
        <>
          <p className="stats-label">Aparato</p>
          <div className="kpis two">
            {DEVICES.map(([k, label, color]) => (
              <div key={k} className="stat kpi">
                <b>{pctOf(a[k], total)}%</b>
                <span>{label} · {a[k].toLocaleString("es")}</span>
                <div className="rank-bar" style={{ marginTop: 8 }}><div style={{ width: `${(a[k] / total) * 100}%`, background: color }} /></div>
              </div>
            ))}
          </div>
          <div className="places">
            <Places key={`p-${period}`} title="Países" rows={a.countries} total={total} />
            <Places key={`c-${period}`} title="Ciudades (top 10)" rows={a.cities} total={total} />
          </div>
        </>
      )}
      <p className="stats-empty" style={{ marginTop: 12 }}>
        Personas, contadas una vez por día{period === "week" ? " (quien entra varios días suma uno por cada día)" : ""}. La ciudad es aproximada: con datos móviles o VPN puede salir otra.
      </p>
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

      <Audience audience={s.audience} />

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
