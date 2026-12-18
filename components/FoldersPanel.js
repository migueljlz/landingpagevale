"use client";
import { useState } from "react";

const post = (url, body, method = "POST") =>
  fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(async (r) => {
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "Error");
    return j;
  });

function summary(s) {
  if (!s) return "Aún no se sincroniza";
  const when = new Date(s.at).toLocaleString("es");
  if (!s.ok) return `❌ ${when} · ${s.error}`;
  return `✅ ${when} · ${s.added.length} nuevos · ${s.updated} actualizados · ${s.removed?.length || 0} eliminados` +
    (s.hidden?.length ? ` · ${s.hidden.length} ocultados` : "") +
    (s.held ? ` · ⚠️ faltan ${s.held} canales de golpe: se ocultaron y se eliminarán si la próxima sincronización lo confirma` : "") +
    (s.restored?.length ? ` · ${s.restored.length} reaparecieron` : "") +
    (s.noPhoto?.length ? ` · ${s.noPhoto.length} sin foto (no se publican)` : "") +
    (s.inactive ? ` · ${s.inactive} inactivos +30 días (ocultos)` : "") +
    (s.photosPending ? ` · ${s.photosPending} fotos pendientes` : "");
}

export default function FoldersPanel({ initialFolders, tgReady }) {
  const [folders, setFolders] = useState(initialFolders);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(null); // slug sincronizando, o "add"
  const [error, setError] = useState("");

  async function sync(list) {
    setError("");
    for (const f of list) {
      setBusy(f.slug);
      try {
        const res = await post("/api/admin/sync", { slug: f.slug });
        setFolders((fs) => fs.map((x) => (x.slug === f.slug ? { ...x, title: res.folder, total: res.total, lastSync: res } : x)));
      } catch (e) {
        setFolders((fs) => fs.map((x) => (x.slug === f.slug ? { ...x, lastSync: { ok: false, error: e.message, at: new Date().toISOString() } } : x)));
      }
    }
    setBusy(null);
    location.reload();
  }

  async function add(e) {
    e.preventDefault();
    setBusy("add"); setError("");
    try {
      const { folders: next } = await post("/api/admin/folders", { link });
      setFolders(next);
      setLink("");
      setBusy(null);
      if (tgReady) sync(next.slice(-1)); // sincroniza la nueva de inmediato
    } catch (e) {
      setError(e.message);
      setBusy(null);
    }
  }

  async function rename(f) {
    const label = prompt("Nombre que verá el público (vacío = el automático):", f.shown || f.title);
    if (label === null) return;
    setError("");
    try {
      const { shown } = await post("/api/admin/folders", { slug: f.slug, label }, "PATCH");
      setFolders((fs) => fs.map((x) => (x.slug === f.slug ? { ...x, shown } : x)));
    } catch (e) {
      setError(e.message);
    }
  }

  async function remove(f) {
    if (!confirm(`¿Quitar la carpeta "${f.title || f.slug}"? Sus canales que no estén en otra carpeta se ELIMINARÁN con sus imágenes. No se puede deshacer.`)) return;
    setError("");
    try {
      const { folders: next } = await post("/api/admin/folders", { slug: f.slug }, "DELETE");
      setFolders(next);
      location.reload();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="panel" style={{ marginBottom: 22 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
        <h2 style={{ fontSize: 19 }}>📲 Carpetas de Telegram ({folders.length})</h2>
        {folders.length > 1 && (
          <button className="btn-ghost" onClick={() => sync(folders)} disabled={!!busy || !tgReady}>🔄 Sincronizar todas</button>
        )}
      </div>
      <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 14 }}>
        Todas se actualizan solas cada día a partir de las 12 pm (hora CDMX). Los canales nuevos se publican; los que ya no estén en ninguna carpeta se eliminan con sus imágenes.
        Los links aparecen en la tarjeta “Únete a todas” de la galería.
      </p>
      {!tgReady && <div className="warn">⚠️ Falta iniciar sesión en Telegram: ejecuta <code>npm run tg:login</code> y reinicia el servidor.</div>}

      <div className="list" style={{ marginBottom: 14 }}>
        {folders.map((f) => (
          <div key={f.slug} className="item" style={{ alignItems: "flex-start" }}>
            <div className="meta">
              <b>📁 {f.title || "Sin sincronizar"} {f.total ? <span style={{ color: "var(--muted)", fontWeight: 400, fontSize: 14 }}>· {f.total} canales</span> : null}</b>
              {f.title && <small>El público ve: <b style={{ display: "inline", fontSize: "inherit", color: "var(--text)" }}>{f.shown || f.title}</b></small>}
              <small>{f.link}</small>
              <small style={{ whiteSpace: "normal", color: f.lastSync && !f.lastSync.ok ? "#ff8a8a" : undefined }}>
                {busy === f.slug ? "⏳ Sincronizando… (1-2 min)" : summary(f.lastSync)}
              </small>
            </div>
            <div className="btns">
              <button onClick={() => sync([f])} disabled={!!busy || !tgReady}>Sincronizar</button>
              <button onClick={() => rename(f)} disabled={!!busy}>Renombrar</button>
              <button className="del" onClick={() => remove(f)} disabled={!!busy}>Quitar</button>
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={add} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input className="tg-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Añadir carpeta: https://t.me/addlist/XXXX" />
        <button className="btn-primary" disabled={!!busy || !link}>{busy === "add" ? "Añadiendo…" : "➕ Añadir carpeta"}</button>
      </form>
      {error && <p className="error" style={{ marginTop: 10 }}>{error}</p>}
    </div>
  );
}
