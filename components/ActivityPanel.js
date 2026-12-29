"use client";
import { useEffect, useState } from "react";
import { flag } from "@/lib/countries";

const LABELS = {
  login: "✅ Entró al panel",
  login_fallido: "❌ Intento de entrada fallido",
  login_bloqueado: "⛔ Conexión bloqueada por intentos",
  logout: "👋 Cerró sesión",
  perfil_creado: "➕ Creó un perfil",
  perfil_editado: "✏️ Editó un perfil",
  perfil_borrado: "🗑 Borró un perfil",
  creadoras_añadidas: "➕ Añadió creadoras",
  creadora_revisada: "🔄 Revisó una creadora",
  creadora_editada: "✏️ Editó una creadora",
  creadora_borrada: "🗑 Borró una creadora",
  carpeta_añadida: "➕ Añadió una carpeta",
  carpeta_renombrada: "✏️ Renombró una carpeta",
  carpeta_quitada: "🗑 Quitó una carpeta",
  admin_creado: "👤 Creó un administrador",
  admin_borrado: "🗑 Eliminó un administrador",
  foto_subida: "📷 Subió una foto",
  sync: "📲 Sincronizó una carpeta",
  cron_sync: "⏰ Sincronización automática",
  cron_creadoras: "⏰ Revisión automática de creadoras",
  error: "⚠️ Error",
};

// Actividad reciente del sitio (solo súper admin; el servidor lo comprueba). Se recarga al abrir la pestaña.
export default function ActivityPanel({ active }) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const r = await fetch("/api/admin/audit", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setEvents(j.events);
    } catch (e) {
      setError(e.message || "No se pudo cargar la actividad");
    }
  }
  useEffect(() => { if (active) load(); }, [active]);

  return (
    <div className="panel" style={{ marginBottom: 22 }}>
      <div className="bar-head" style={{ marginBottom: 14 }}>
        <h2 style={{ fontSize: 19 }}>🛡 Actividad reciente</h2>
        <button className="btn-ghost" onClick={load}>🔄 Actualizar</button>
      </div>
      {error && <p className="error">{error}</p>}
      {!events && !error && <p className="stats-empty">Cargando…</p>}
      {events?.length === 0 && <p className="stats-empty">Aún no hay actividad registrada.</p>}
      <div className="list">
        {events?.map((e, i) => (
          <div key={`${e.at}${i}`} className="item">
            <div className="meta">
              <b>{LABELS[e.type] || e.type}</b>
              <small style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}>
                {new Date(e.at).toLocaleString("es")}
                {e.user && ` · ${e.user}`}
                {e.country && ` · ${flag(e.country)} ${e.country}`}
                {e.detail && ` · ${e.detail}`}
              </small>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
