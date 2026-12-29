"use client";
import { useState } from "react";

const call = (method, body) =>
  fetch("/api/admin/users", { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) }).then(async (r) => {
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "Error");
    return j.admins;
  });

const fmt = (d) => (d ? new Date(d).toLocaleDateString("es") : "nunca");

export default function AdminsPanel({ initialAdmins, me, isSuper }) {
  const [admins, setAdmins] = useState(initialAdmins);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(e) {
    e.preventDefault();
    setBusy(true); setError(""); setMsg("");
    try {
      setAdmins(await call("POST", { username, password }));
      setMsg(`✅ Admin "${username.toLowerCase()}" creado. Pásale su usuario y contraseña por un medio privado.`);
      setUsername(""); setPassword("");
    } catch (e) { setError(e.message); }
    setBusy(false);
  }

  async function remove(a) {
    if (!confirm(`¿Quitar el acceso de "${a.username}"? Perderá el acceso al instante.`)) return;
    setError(""); setMsg("");
    try { setAdmins(await call("DELETE", { username: a.username })); } catch (e) { setError(e.message); }
  }

  function generate() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    setPassword([...bytes].map((b) => chars[b % chars.length]).join(""));
  }

  return (
    <div className="panel" style={{ marginBottom: 22 }}>
      <h2 style={{ fontSize: 19, marginBottom: 6 }}>👥 Administradores ({admins.length})</h2>
      <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 14 }}>
        {isSuper
          ? "Los administradores pueden gestionar el contenido del sitio; solo tú puedes crear o quitar accesos y ver la actividad. El súper admin no se puede eliminar."
          : "Solo el súper admin puede crear o quitar accesos."}
      </p>
      <div className="list" style={{ marginBottom: 14 }}>
        {admins.map((a) => (
          <div key={a.username} className="item">
            <div className="meta">
              <b>
                {a.isSuper ? "👑" : "👤"} {a.username}
                {a.isSuper && <span className="pill" style={{ background: "var(--gold)", color: "#3a2500" }}>SÚPER ADMIN</span>}
                {a.username === me && <span className="pill" style={{ background: "#2aabee" }}>TÚ</span>}
              </b>
              {!a.isSuper && <small>Creado {fmt(a.createdAt)} por {a.createdBy} · último acceso: {fmt(a.lastLogin)}</small>}
            </div>
            {isSuper && !a.isSuper && a.username !== me && (
              <div className="btns"><button className="del" onClick={() => remove(a)}>Quitar acceso</button></div>
            )}
          </div>
        ))}
      </div>
      {isSuper && <form onSubmit={add} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input className="tg-link" style={{ minWidth: 160 }} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="usuario (ej. sofia_admin)" autoComplete="off" />
        <input className="tg-link" style={{ minWidth: 200 }} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="contraseña (mín. 10)" autoComplete="new-password" />
        <button type="button" className="btn-ghost" onClick={generate}>🎲 Generar</button>
        <button className="btn-primary" disabled={busy || !username || !password}>{busy ? "Creando…" : "➕ Añadir admin"}</button>
      </form>}
      {error && <p className="error" style={{ marginTop: 10 }}>{error}</p>}
      {msg && <p style={{ color: "var(--green)", marginTop: 10, fontSize: 14 }}>{msg}</p>}
    </div>
  );
}
