"use client";
import { useState } from "react";

export default function LoginForm() {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    const r = await fetch("/api/admin/login", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user, password }),
    });
    if (r.ok) location.reload();
    else { setError((await r.json()).error || "Error"); setBusy(false); }
  }

  return (
    <div className="admin-wrap">
      <form className="panel login" onSubmit={submit}>
        <h1>🔐 Panel admin</h1>
        <p>Ingresa tus credenciales para administrar la galería.</p>
        <div className="field"><label>Usuario</label><input value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username" required /></div>
        <div className="field"><label>Contraseña</label><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></div>
        {error && <p className="error">{error}</p>}
        <button className="btn-primary" style={{ width: "100%" }} disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
    </div>
  );
}
