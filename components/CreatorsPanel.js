"use client";
import { useState } from "react";
import { COUNTRIES, flag } from "@/lib/countries";
import { uploadImage } from "./compress";

const call = (url, method, body) =>
  fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) }).then(async (r) => {
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "Error");
    return j;
  });

const STATE = {
  ok: null,
  pending: { text: "SIN LEER", bg: "#64748b" },
  error: { text: "NO SE PUDO REVISAR", bg: "#b7791f" },
  broken: { text: "LINK ROTO", bg: "#dc2626" },
};
const fmt = (d) => (d ? new Date(d).toLocaleString("es") : "nunca");

const INFO = {
  patreon: { label: "Patreon", emoji: "🧡", example: "https://www.patreon.com/nombre" },
  fanvue: { label: "Fanvue", emoji: "💚", example: "https://www.fanvue.com/nombre (lo que va después de ? se quita solo)" },
  tiktok: { label: "TikTok", emoji: "🎵", example: "https://www.tiktok.com/@usuario\n@usuario" },
  // manual: la plataforma no deja leer sus páginas; el nombre va en la lista y la foto se sube aquí
  instagram: { label: "Instagram", emoji: "📸", example: "https://www.instagram.com/usuario | Nombre\n@usuario | Nombre", manual: true },
};

// Panel de una plataforma de creadoras (Patreon, Fanvue, TikTok, Instagram): añadir links, revisar, editar, ocultar y borrar
export default function CreatorsPanel({ platform, initial }) {
  const { label, emoji, example, manual } = INFO[platform];
  const api = `/api/admin/creators/${platform}`;
  const [list, setList] = useState(initial);
  const [links, setLinks] = useState("");
  const [busy, setBusy] = useState(null); // id que se está leyendo, o "add"
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [editing, setEditing] = useState(null);

  const put = (p) => setList((l) => l.map((x) => (x.id === p.id ? { ...p, clicks: x.clicks } : x)));

  // Lee las páginas una por una para ir mostrando el avance
  async function check(items) {
    setError("");
    let i = 0, broken = 0;
    for (const p of items) {
      i++;
      setBusy(p.id);
      setProgress(`Leyendo ${i} de ${items.length}: ${p.name || p.vanity}…`);
      try {
        const r = await call(`${api}/${p.id}`, "POST");
        put(r);
        if (r.status?.state === "broken") broken++;
      } catch (e) {
        setError(`${p.vanity}: ${e.message}`);
      }
    }
    setBusy(null);
    setProgress("");
    setMsg(`✅ ${items.length} revisados${broken ? ` · ${broken} con el link roto (abajo)` : ""}`);
  }

  async function add(e) {
    e.preventDefault();
    setBusy("add"); setError(""); setMsg("");
    try {
      const { added, skipped } = await call(api, "POST", { links });
      setList((l) => [...l, ...added.map((a) => ({ ...a, clicks: 0 }))]);
      setLinks("");
      if (skipped.length) setError(`No se añadieron: ${skipped.join(", ")}`);
      setBusy(null);
      if (!added.length) return;
      if (manual) setMsg(`✅ ${added.length} en la lista. Sube la foto de cada una con 📷 para que aparezca en el sitio.`);
      else await check(added);
    } catch (e) {
      setError(e.message);
      setBusy(null);
    }
  }

  async function save(p) {
    setError("");
    try { put(await call(`${api}/${p.id}`, "PUT", p)); return true; } catch (e) { setError(e.message); return false; }
  }

  async function photo(p, file) {
    if (!file?.type.startsWith("image/")) return;
    setBusy(p.id); setError("");
    try { await save({ ...p, image: await uploadImage(file) }); } catch (e) { setError(e.message); }
    setBusy(null);
  }

  async function remove(p) {
    if (!confirm(`¿Eliminar el ${label} de ${p.name || p.vanity}?`)) return;
    await call(`${api}/${p.id}`, "DELETE");
    setList((l) => l.filter((x) => x.id !== p.id));
  }

  const broken = list.filter((p) => p.status?.state === "broken");

  return (
    <div className="panel" style={{ marginBottom: 22 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
        <h2 style={{ fontSize: 19 }}>{emoji} {label} ({list.length})</h2>
        {!manual && list.length > 0 && (
          <button className="btn-ghost" onClick={() => check(list)} disabled={!!busy}>🔄 Revisar todos</button>
        )}
      </div>
      <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 14 }}>
        {manual
          ? `Pega tu lista: un link o @usuario por línea y, si quieres, el nombre al lado. ${label} no deja leer sus perfiles, así que la foto se sube aquí con 📷; sin foto no se muestran. `
          : `Pega links de ${label} y se cargan solos la foto, el nombre y la descripción. Cada día se revisan de nuevo; lo que edites a mano se respeta. `}
        Se muestran en <a href={`/${platform}`} target="_blank" style={{ textDecoration: "underline" }}>/{platform}</a>.
      </p>

      {broken.length > 0 && (
        <div className="warn" style={{ marginBottom: 14 }}>
          ⚠️ <b>{broken.length} {broken.length === 1 ? "link no funciona" : "links no funcionan"}</b> (la página ya no existe). No se muestran en el sitio; elimínalos u ocúltalos:
          <div className="list" style={{ marginTop: 10 }}>
            {broken.map((p) => (
              <div key={p.id} className="item">
                <div className="meta">
                  <b>{p.name || p.vanity}</b>
                  <small><a href={p.url} target="_blank" rel="noopener noreferrer">{p.url}</a> · {p.status.error} · revisado {fmt(p.status.checkedAt)}</small>
                </div>
                <div className="btns">
                  <button onClick={() => check([p])} disabled={!!busy}>Revisar otra vez</button>
                  {!p.hidden && <button onClick={() => save({ ...p, hidden: true })}>Ocultar</button>}
                  <button className="del" onClick={() => remove(p)}>Eliminar</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {progress && <p style={{ marginBottom: 10, fontSize: 14 }}>⏳ {progress}</p>}

      <div className="list" style={{ marginBottom: 14 }}>
        {list.map((p) => {
          const st = (p.status?.state || "pending") in STATE ? STATE[p.status?.state || "pending"] : STATE.pending;
          return (
            <div key={p.id}>
              <div className={`item ${editing === p.id ? "editing" : ""}`} style={{ opacity: p.hidden || p.status?.state === "broken" || !p.image ? 0.5 : 1 }}>
                {p.image ? <img src={p.image} alt="" /> : <div style={{ width: 52, height: 52, borderRadius: 12, background: "#1e293b", flexShrink: 0 }} />}
                <div className="meta">
                  <b>
                    {flag(p.country)} {p.name || p.vanity}
                    {p.featured && <span className="pill" style={{ background: "var(--gold)", color: "#3a2500" }}>DESTACADA</span>}
                    {p.hidden && <span className="pill" style={{ background: "#475569" }}>OCULTA</span>}
                    {st && <span className="pill" style={{ background: st.bg }} title={p.status?.error}>{st.text}</span>}
                    {p.status?.state === "ok" && !p.image && <span className="pill" style={{ background: "#b7791f" }} title="Sin foto no se muestra en el sitio: súbele una con Editar">SIN FOTO</span>}
                  </b>
                  <small><a href={p.url} target="_blank" rel="noopener noreferrer">{p.url}</a></small>
                  <small>
                    👁 {p.clicks} clics{!manual && ` · revisado ${fmt(p.status?.checkedAt)}`}
                    {p.status?.state === "error" && ` · ${p.status.error}`}
                    {busy === p.id && (manual ? " · ⏳ subiendo…" : " · ⏳ leyendo…")}
                  </small>
                </div>
                <div className="btns">
                  {!p.image && p.name && (
                    <label>
                      📷 Subir foto
                      <input type="file" accept="image/*" hidden disabled={!!busy} onChange={(e) => photo(p, e.target.files[0])} />
                    </label>
                  )}
                  <button onClick={() => save({ ...p, featured: !p.featured })} title="Destacar">{p.featured ? "★" : "☆"}</button>
                  <button onClick={() => save({ ...p, hidden: !p.hidden })} title="Ocultar/mostrar">{p.hidden ? "🙈" : "👁"}</button>
                  <button onClick={() => setEditing(editing === p.id ? null : p.id)}>Editar</button>
                  {!manual && <button onClick={() => check([p])} disabled={!!busy} title="Volver a leer su página">🔄</button>}
                  <button className="del" onClick={() => remove(p)}>Borrar</button>
                </div>
              </div>
              {editing === p.id && <EditForm p={p} label={label} onCancel={() => setEditing(null)} onSave={async (v) => (await save(v)) && setEditing(null)} />}
            </div>
          );
        })}
      </div>

      <form onSubmit={add} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
        <textarea className="tg-link" rows={3} style={{ flex: 1, minWidth: 240, resize: "vertical" }} value={links}
          onChange={(e) => setLinks(e.target.value)} placeholder={`Pega uno o varios links (uno por línea):\n${example}`} />
        <button className="btn-primary" disabled={!!busy || !links.trim()}>{busy === "add" ? "Añadiendo…" : "➕ Añadir"}</button>
      </form>
      {error && <p className="error" style={{ marginTop: 10 }}>{error}</p>}
      {msg && <p style={{ color: "var(--green)", marginTop: 10, fontSize: 14 }}>{msg}</p>}
    </div>
  );
}

function EditForm({ p, label, onSave, onCancel }) {
  const [f, setF] = useState({ ...p, tags: (p.tags || []).join(", ") });
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function photo(file) {
    if (!file?.type.startsWith("image/")) return;
    setUploading(true); setErr("");
    try { setF((x) => ({ ...x, image: "" })); const url = await uploadImage(file); setF((x) => ({ ...x, image: url })); }
    catch (e) { setErr(e.message); setF((x) => ({ ...x, image: p.image })); }
    setUploading(false);
  }

  return (
    <form className="panel" style={{ margin: "8px 0 14px" }} onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
        {f.image && <img src={f.image} alt="" style={{ width: 72, height: 72, borderRadius: 14, objectFit: "cover" }} />}
        <label className="btn-ghost" style={{ cursor: "pointer" }}>
          {uploading ? "Subiendo…" : "📷 Cambiar foto"}
          <input type="file" accept="image/*" hidden onChange={(e) => photo(e.target.files[0])} />
        </label>
        {p.pt?.image && f.image !== p.pt.image && (
          <button type="button" className="btn-ghost" onClick={() => setF({ ...f, image: p.pt.image })}>↩︎ Usar la de {label}</button>
        )}
      </div>
      <div className="field"><label>Nombre *</label><input value={f.name} onChange={set("name")} maxLength={60} required /></div>
      <div className="field"><label>Frase corta (se ve en la tarjeta)</label><input value={f.tagline || ""} onChange={set("tagline")} maxLength={120} /></div>
      <div className="field"><label>Descripción</label><textarea rows={3} value={f.bio || ""} onChange={set("bio")} maxLength={600} /></div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <div className="field" style={{ flex: 1, minWidth: 160 }}>
          <label>País</label>
          <select value={f.country || ""} onChange={set("country")}>
            <option value="">—</option>
            {Object.entries(COUNTRIES).map(([c, n]) => <option key={c} value={c}>{flag(c)} {n}</option>)}
          </select>
        </div>
        <div className="field" style={{ flex: 2, minWidth: 200 }}><label>Etiquetas (separadas por coma)</label><input value={f.tags} onChange={set("tags")} /></div>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <button className="btn-primary" disabled={uploading || (p.image && !f.image)}>Guardar</button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancelar</button>
      </div>
      {err && <p className="error">{err}</p>}
    </form>
  );
}
