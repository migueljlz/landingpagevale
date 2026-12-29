"use client";
import { useEffect, useRef, useState } from "react";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export default function LoginForm() {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState(false); // lo pide el servidor tras varios fallos
  const [token, setToken] = useState("");
  const box = useRef(null);
  const widget = useRef(null);

  // El script de la verificación solo se carga cuando hace falta
  useEffect(() => {
    if (!captcha || !SITE_KEY) return;
    const render = () => {
      if (widget.current !== null || !window.turnstile) return;
      widget.current = window.turnstile.render(box.current, {
        sitekey: SITE_KEY, theme: "dark", callback: setToken,
        "expired-callback": () => setToken(""), "error-callback": () => setToken(""),
      });
    };
    let script = document.getElementById("cf-turnstile-script");
    if (!script && !window.turnstile) {
      script = document.createElement("script");
      script.id = "cf-turnstile-script"; // no llamarlo "turnstile": el navegador lo confundiría con window.turnstile
      script.src = SCRIPT;
      script.async = true;
      script.onerror = () => { script.remove(); setError("No se pudo cargar la verificación. Recarga la página."); };
      document.head.appendChild(script);
    }
    script?.addEventListener("load", render);
    render();
    return () => {
      script?.removeEventListener("load", render);
      if (widget.current !== null) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [captcha]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/admin/login", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user, password, captcha: token }),
      });
      if (r.ok) return location.reload();
      const j = await r.json().catch(() => ({}));
      setError(j.error || "Algo salió mal. Vuelve a probar.");
      if (j.captcha) setCaptcha(true);
    } catch {
      setError("No se pudo conectar. Revisa tu internet y vuelve a probar.");
    }
    // Cada verificación sirve una sola vez
    if (widget.current !== null) window.turnstile.reset(widget.current);
    setToken("");
    setBusy(false);
  }

  return (
    <div className="admin-wrap">
      <form className="panel login" onSubmit={submit}>
        <h1>🔐 Panel admin</h1>
        <p>Ingresa tus credenciales para administrar la galería.</p>
        <div className="field"><label>Usuario</label><input value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username" required /></div>
        <div className="field"><label>Contraseña</label><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></div>
        {captcha && <div ref={box} style={{ marginBottom: 12, minHeight: 65 }} />}
        {error && <p className="error">{error}</p>}
        <button className="btn-primary" style={{ width: "100%" }} disabled={busy || (captcha && SITE_KEY && !token)}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
    </div>
  );
}
