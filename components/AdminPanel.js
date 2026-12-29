"use client";
import { useEffect, useRef, useState } from "react";
import { COUNTRIES, flag } from "@/lib/countries";
import FoldersPanel from "./FoldersPanel";
import AdminsPanel from "./AdminsPanel";
import CreatorsPanel from "./CreatorsPanel";
import ActivityPanel from "./ActivityPanel";
import { Overview, Audience, FolderStats } from "./AdminStats";
import { num, Seg } from "./AdminCharts";
import { compress } from "./compress";
import { isInactive, daysSince, INACTIVE_DAYS, hiddenReason } from "@/lib/visibility";
import { duplicateGroups } from "@/lib/duplicates";
import { freq } from "@/lib/format";

const EMPTY = {
  name: "", telegram: "", image: "", bio: "", age: "", heightCm: "", country: "", tags: "",
  members: "", photos: "", cover: "", access: "free", featured: false, hidden: false,
};

const TABS = [
  ["resumen", "📊 Resumen"], ["publico", "🌎 Público"], ["perfiles", "💃 Perfiles"], ["carpetas", "📲 Carpetas"],
  ["plataformas", "🔗 Plataformas"], ["revisar", "🔎 Revisar"], ["equipo", "👥 Equipo"],
];
const SUPER_TABS = [...TABS, ["actividad", "🛡 Actividad"]]; // solo para el súper admin

const PLATFORM_TABS = [["patreon", "🧡 Patreon"], ["fanvue", "💚 Fanvue"], ["tiktok", "🎵 TikTok"], ["instagram", "📸 Instagram"]];

export default function AdminPanel({ initial, storage, folders = [], tgReady, admins = [], me, creators = {}, stats }) {
  const myTabs = me.isSuper ? SUPER_TABS : TABS;
  // La pestaña va en la dirección (#perfiles) para volver a ella al recargar
  const [tab, setTab] = useState("resumen");
  useEffect(() => {
    const h = location.hash.slice(1);
    if (myTabs.some(([k]) => k === h)) setTab(h);
  }, []);
  // En celular, la pestaña elegida queda a la vista
  const tabs = useRef(null);
  useEffect(() => {
    const on = tabs.current.querySelector(".on");
    tabs.current.scrollTo({ left: on.offsetLeft - (tabs.current.clientWidth - on.offsetWidth) / 2 });
  }, [tab]);
  function go(k) {
    setTab(k);
    history.replaceState(null, "", `#${k}`);
    window.scrollTo({ top: 0 });
  }

  const [profiles, setProfiles] = useState(initial);
  const [platform, setPlatform] = useState("patreon");
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(null);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function upload(file, field) {
    if (!file || !file.type.startsWith("image/")) return;
    setUploading(field); setError("");
    try {
      const fd = new FormData();
      fd.append("file", await compress(file).catch(() => file));
      const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setForm((f) => ({ ...f, [field]: j.url }));
    } catch (e) {
      setError(e.message || "No se pudo subir la imagen");
    }
    setUploading(false);
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true); setError(""); setMsg("");
    const r = await fetch(editing ? `/api/admin/profiles/${editing}` : "/api/admin/profiles", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setError(j.error || "Error al guardar");
    if (editing) setProfiles(profiles.map((p) => (p.id === editing ? { ...j, clicks: p.clicks } : p)));
    else setProfiles([{ ...j, clicks: 0 }, ...profiles]);
    setMsg(editing ? "✅ Cambios guardados" : "✅ Perfil publicado");
    reset();
  }

  function edit(p) {
    setEditing(p.id);
    setForm({ ...EMPTY, ...p, cover: p.cover || "", tags: (p.tags || []).join(", "), age: p.age ?? "", heightCm: p.heightCm ?? "", photos: p.photos ?? "" });
    setError(""); setMsg("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reset() { setEditing(null); setForm(EMPTY); }

  async function remove(p) {
    if (!confirm(`¿Eliminar a ${p.name}? Esta acción no se puede deshacer.`)) return;
    const r = await fetch(`/api/admin/profiles/${p.id}`, { method: "DELETE" });
    if (r.ok) { setProfiles(profiles.filter((x) => x.id !== p.id)); if (editing === p.id) reset(); }
  }

  async function quickToggle(p, key) {
    const body = { ...p, [key]: !p[key] };
    const r = await fetch(`/api/admin/profiles/${p.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) { const j = await r.json(); setProfiles(profiles.map((x) => (x.id === p.id ? { ...j, clicks: p.clicks } : x))); }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    location.href = "/";
  }

  const [listQ, setListQ] = useState("");
  const inactive = profiles.filter((p) => isInactive(p)).sort((a, b) => (b.membersCount || 0) - (a.membersCount || 0));
  const dupGroups = duplicateGroups(profiles.filter((p) => !hiddenReason(p)));
  const dupIds = new Set(dupGroups.flatMap((g) => g.others.map((o) => o.id)));
  const notDup = profiles.filter((p) => p.notDuplicate);
  const shownList = listQ ? profiles.filter((p) => p.name.toLowerCase().includes(listQ.toLowerCase())) : profiles;
  const review = dupGroups.length + inactive.length;
  const broken = Object.values(creators).flat().filter((c) => c.status?.state === "broken").length;
  const totalFollowers = profiles.reduce((s, p) => s + p.clicks, 0); // clics al botón de Telegram
  const top = [...profiles].sort((a, b) => b.clicks - a.clicks)[0];

  return (
    <div className="admin-wrap">
      <header className="admin-hero">
        <div>
          <h1>Hola, {me.username} {me.isSuper ? "👑" : "❤️"}</h1>
          <p><b>{num(profiles.length)}</b> perfiles · <b>{num(totalFollowers)}</b> nuevos seguidores desde siempre{top?.clicks ? <> · la más popular: <b>{top.name}</b></> : null}</p>
        </div>
        <div className="actions">
          <a className="btn-ghost" href="/" target="_blank">Ver sitio ↗</a>
          <button className="btn-ghost" onClick={logout}>Cerrar sesión</button>
        </div>
      </header>

      <nav ref={tabs} className="admin-tabs" aria-label="Secciones del panel">
        {myTabs.map(([k, l]) => (
          <button key={k} type="button" className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}>
            {l}
            {k === "revisar" && review > 0 && <small>{review}</small>}
            {k === "plataformas" && broken > 0 && <small className="alert" title="Links que no funcionan">⚠️ {broken}</small>}
          </button>
        ))}
      </nav>

      {storage.problem && (
        <div className="warn">
          ⚠️ {storage.problem}. Sin esto no se guardarán los cambios.
          <div style={{ marginTop: 8, fontSize: 13, color: "#e8d9a8" }}>
            Entorno: <b>{storage.env || "?"}</b> · Variables de almacenamiento que ve el sitio:{" "}
            <b>{storage.seen?.length ? storage.seen.join(", ") : "ninguna"}</b>
            {storage.hints?.map((h) => <div key={h}>→ {h}</div>)}
          </div>
        </div>
      )}

      {/* Las pestañas ocultas siguen montadas para no perder lo que se esté escribiendo */}
      <View id="resumen" tab={tab}>
        {stats ? <Overview s={stats} totalFollowers={totalFollowers} /> : <div className="warn">No se pudieron cargar las estadísticas. Recarga la página para intentarlo otra vez.</div>}
      </View>
      <View id="publico" tab={tab}>
        {stats ? <Audience audience={stats.audience} /> : <div className="warn">No se pudieron cargar las estadísticas. Recarga la página para intentarlo otra vez.</div>}
      </View>
      <View id="carpetas" tab={tab}>
        {stats && <FolderStats folders={stats.folders} />}
        <FoldersPanel initialFolders={folders} tgReady={tgReady} />
      </View>
      <View id="plataformas" tab={tab}>
        <div style={{ marginBottom: 16 }}><Seg label="Plataforma" options={PLATFORM_TABS} value={platform} onChange={setPlatform} /></div>
        {PLATFORM_TABS.map(([k]) => <div key={k} hidden={platform !== k}><CreatorsPanel platform={k} initial={creators[k] || []} /></div>)}
      </View>
      <View id="equipo" tab={tab}>
        <AdminsPanel initialAdmins={admins} me={me.username} isSuper={me.isSuper} />
      </View>
      {me.isSuper && <View id="actividad" tab={tab}><ActivityPanel active={tab === "actividad"} /></View>}

      <View id="revisar" tab={tab}>
      {review === 0 && notDup.length === 0 && <div className="panel"><p className="stats-empty">✅ Todo en orden: no hay duplicados ni canales inactivos.</p></div>}
      {(dupGroups.length > 0 || notDup.length > 0) && (
        <div className="panel" style={{ marginBottom: 22 }}>
          <h2 style={{ fontSize: 19, marginBottom: 6 }}>👯 Posibles duplicados ({dupGroups.length})</h2>
          <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 14 }}>
            Canales con el mismo nombre y apellido o la misma foto de perfil. En la galería solo se muestra el <b>más activo</b>;
            los demás se ocultan solos. Si no son la misma chica, pulsa “No es la misma” para mostrarla también.
          </p>
          <div className="list inactive-list">
            {dupGroups.map((g) => (
              <div key={g.keep.id} className="dup-group">
                {[g.keep, ...g.others].map((p, i) => (
                  <div key={p.id} className="item" style={{ opacity: i === 0 ? 1 : 0.7 }}>
                    <img src={p.image} alt="" />
                    <div className="meta">
                      <b>
                        {p.name}
                        {i === 0
                          ? <span className="pill" style={{ background: "var(--green)", color: "#06301a" }}>SE MUESTRA</span>
                          : <span className="pill" style={{ background: "#64748b" }}>OCULTA</span>}
                        {i === 0 && <span className="pill" style={{ background: "#334155" }}>{g.why === "name" ? "MISMO NOMBRE" : "MISMA FOTO"}</span>}
                      </b>
                      <small>{p.postsPerDay > 0 ? `Publica ${freq(p.postsPerDay)}` : "Casi no publica"} · {p.members || 0} suscriptores</small>
                      <small>{p.telegram}</small>
                    </div>
                    {i > 0 && (
                      <div className="btns">
                        <button onClick={() => quickToggle(p, "notDuplicate")}>👁 No es la misma</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
            {notDup.length > 0 && (
              <p style={{ color: "var(--muted)", fontSize: 13, margin: "6px 2px" }}>
                Marcadas como distintas:{" "}
                {notDup.map((p) => (
                  <button key={p.id} className="linklike" onClick={() => quickToggle(p, "notDuplicate")} title="Volver a revisar como duplicado">
                    {p.name} ↺
                  </button>
                ))}
              </p>
            )}
          </div>
        </div>
      )}

      {inactive.length > 0 && (
        <div className="panel" style={{ marginBottom: 22 }}>
          <h2 style={{ fontSize: 19, marginBottom: 6 }}>💤 Canales inactivos ({inactive.length})</h2>
          <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 14 }}>
            Llevan más de {INACTIVE_DAYS} días sin publicar y están ocultos de la galería. Si uno vuelve a publicar, reaparece solo.
            Puedes mostrarlo de todos modos.
          </p>
          <div className="list inactive-list">
            {inactive.map((p) => (
              <div key={p.id} className="item" style={{ opacity: p.showInactive ? 1 : 0.75 }}>
                <img src={p.image} alt="" />
                <div className="meta">
                  <b>
                    {p.name}
                    {p.showInactive && <span className="pill" style={{ background: "var(--green)", color: "#06301a" }}>VISIBLE</span>}
                  </b>
                  <small>{p.lastPostAt ? `Último post hace ${daysSince(p.lastPostAt)} días` : "Sin ningún post"} · {p.members || 0} suscriptores</small>
                  <small>{p.telegram}</small>
                </div>
                <div className="btns">
                  <button onClick={() => quickToggle(p, "showInactive")}>{p.showInactive ? "🙈 Ocultar" : "👁 Mostrar"}</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      </View>

      <View id="perfiles" tab={tab}>
      <div className="admin-grid">
        <form className="panel" onSubmit={save}>
          <h2 style={{ fontSize: 19, marginBottom: 14 }}>{editing ? "✏️ Editar perfil" : "➕ Nuevo perfil"}</h2>

          <div className="dropzones">
            <Dropzone label="Foto de perfil *" hint="De Telegram" value={form.image} busy={uploading === "image"} onFile={(f) => upload(f, "image")} />
            <Dropzone label="Foto adicional" hint="Opcional · se muestra primero" value={form.cover} busy={uploading === "cover"} onFile={(f) => upload(f, "cover")} onClear={() => setForm((f) => ({ ...f, cover: "" }))} />
          </div>
          <p className="hint" style={{ fontSize: 12, color: "var(--muted)", margin: "-4px 0 14px" }}>
            Si añades una foto adicional, será la portada de la tarjeta y la de Telegram aparece como avatar y al pasar el mouse.
          </p>

          <div className="field"><label>Nombre *</label><input value={form.name} onChange={set("name")} placeholder="Valentina" required /></div>
          <div className="field">
            <label>URL del canal de Telegram *</label>
            <input value={form.telegram} onChange={set("telegram")} placeholder="https://t.me/tucanal" required />
          </div>
          <div className="field">
            <label>Descripción</label>
            <textarea rows={3} value={form.bio} onChange={set("bio")} placeholder="Fotos diarias, chat y contenido exclusivo 💋" maxLength={300} />
          </div>
          <div className="row3">
            <div className="field"><label>Edad</label><input type="number" min="18" max="99" value={form.age} onChange={set("age")} placeholder="23" /></div>
            <div className="field"><label>Estatura (cm)</label><input type="number" min="120" max="220" value={form.heightCm} onChange={set("heightCm")} placeholder="168" /></div>
            <div className="field"><label>Nº fotos</label><input type="number" min="0" value={form.photos} onChange={set("photos")} placeholder="350" /></div>
          </div>
          <div className="row">
            <div className="field">
              <label>País</label>
              <select value={form.country} onChange={set("country")}>
                <option value="">—</option>
                {Object.entries(COUNTRIES).map(([c, n]) => <option key={c} value={c}>{flag(c)} {n}</option>)}
              </select>
            </div>
            <div className="field"><label>Miembros del canal</label><input value={form.members} onChange={set("members")} placeholder="12.4K" /></div>
          </div>
          <div className="field">
            <label>Etiquetas</label>
            <input value={form.tags} onChange={set("tags")} placeholder="latina, fitness, cosplay" />
            <span className="hint">Separadas por comas. Se usan como filtros en la galería.</span>
          </div>
          <div className="field">
            <label>Acceso</label>
            <select value={form.access} onChange={set("access")}>
              <option value="free">Gratis</option>
              <option value="vip">VIP (de pago)</option>
            </select>
          </div>
          <label className="check"><input type="checkbox" checked={form.featured} onChange={set("featured")} /> ⭐ Destacada (aparece primero)</label>
          <label className="check"><input type="checkbox" checked={form.hidden} onChange={set("hidden")} /> 🙈 Oculta (no se muestra en la galería)</label>

          {error && <p className="error">{error}</p>}
          {msg && <p style={{ color: "var(--green)", margin: "6px 0 12px" }}>{msg}</p>}
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn-primary" style={{ flex: 1 }} disabled={busy || uploading}>
              {busy ? "Guardando…" : editing ? "Guardar cambios" : "Publicar perfil"}
            </button>
            {editing && <button type="button" className="btn-ghost" onClick={reset}>Cancelar</button>}
          </div>
        </form>

        <div className="panel">
          <h2 style={{ fontSize: 19, marginBottom: 10 }}>Perfiles ({profiles.length})</h2>
          <input className="tg-link" style={{ width: "100%", marginBottom: 12 }} value={listQ} onChange={(e) => setListQ(e.target.value)} placeholder="🔍 Buscar perfil…" />
          {profiles.length === 0 && <p style={{ color: "var(--muted)" }}>Aún no hay perfiles. Crea el primero ←</p>}
          <div className="list">
            {shownList.map((p) => (
              <div key={p.id} className={`item ${editing === p.id ? "editing" : ""}`} style={{ opacity: p.hidden || (isInactive(p) && !p.showInactive) || dupIds.has(p.id) ? 0.5 : 1 }}>
                <img src={p.image} alt="" />
                <div className="meta">
                  <b>
                    {flag(p.country)} {p.name}
                    {p.featured && <span className="pill" style={{ background: "var(--gold)", color: "#3a2500" }}>DESTACADA</span>}
                    {p.access === "vip" && <span className="pill" style={{ background: "#8b5cf6" }}>VIP</span>}
                    {p.hidden && <span className="pill" style={{ background: "#475569" }}>{p.tg?.noPhoto ? "SIN FOTO EN TELEGRAM" : p.tg?.noLink ? "SIN LINK PÚBLICO" : p.tg?.missing ? "FUERA DE LA CARPETA" : "OCULTA"}</span>}
                    {p.source === "telegram" && <span className="pill" style={{ background: "#2aabee" }}>TG</span>}
                    {isInactive(p) && <span className="pill" style={{ background: "#64748b" }}>INACTIVA{p.showInactive ? " (VISIBLE)" : ""}</span>}
                    {dupIds.has(p.id) && <span className="pill" style={{ background: "#7c3aed" }}>DUPLICADA</span>}
                  </b>
                  <small>{p.telegram}</small>
                  <small>
                    👁 {p.clicks} clics
                    {p.activityCheckedAt && ` · 📝 ${p.postsPerDay} posts/día · 📈 ${p.avgViews} vistas/post · último post ${p.lastPostAt ? `hace ${daysSince(p.lastPostAt)} d` : "nunca"}`}
                  </small>
                </div>
                <div className="btns">
                  <button onClick={() => quickToggle(p, "featured")} title="Destacar">{p.featured ? "★" : "☆"}</button>
                  <button onClick={() => quickToggle(p, "hidden")} title="Ocultar/mostrar">{p.hidden ? "🙈" : "👁"}</button>
                  <button onClick={() => edit(p)}>Editar</button>
                  <button className="del" onClick={() => remove(p)}>Borrar</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      </View>
    </div>
  );
}

function View({ id, tab, children }) {
  return <section className="admin-view" hidden={tab !== id}>{children}</section>;
}

function Dropzone({ label, hint, value, busy, onFile, onClear }) {
  const ref = useRef();
  const [drag, setDrag] = useState(false);
  return (
    <div>
      <div className="dropzone-label">
        <span>{label} <small style={{ fontWeight: 400 }}>· {hint}</small></span>
        {value && onClear && <button type="button" onClick={onClear}>Quitar</button>}
      </div>
      <div
        className={`dropzone ${drag ? "drag" : ""}`}
        onClick={() => ref.current.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]); }}
      >
        {value && <img src={value} alt="" />}
        <span style={{ position: "relative", padding: 12, fontSize: 13, background: value ? "rgba(0,0,0,.55)" : "none", borderRadius: 10 }}>
          {busy ? "Subiendo…" : value ? "Cambiar" : "📷 Arrastra o haz clic"}
        </span>
        <input ref={ref} type="file" accept="image/*" onChange={(e) => onFile(e.target.files[0])} />
      </div>
    </div>
  );
}
