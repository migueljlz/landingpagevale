"use client";
import { useEffect, useState } from "react";

// Aviso +18 (se muestra una sola vez por navegador)
export default function AgeGate({ siteName }) {
  const [gate, setGate] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem("mf_18") !== "1") setGate(true);
    } catch {}
  }, []);
  if (!gate) return null;
  return (
    <div className="gate">
      <div className="gate-box">
        <div className="gate-heart">❤️</div>
        <h2>Bienvenido a {siteName}</h2>
        <p>Este sitio contiene contenido para adultos. Todas las chicas son <b>personajes generados por inteligencia artificial</b>.</p>
        <p>¿Eres mayor de 18 años?</p>
        <div className="gate-actions">
          <button className="btn-primary" onClick={() => { try { localStorage.setItem("mf_18", "1"); } catch {} setGate(false); }}>Sí, soy mayor de 18</button>
          <a className="btn-ghost" href="https://www.google.com">Salir</a>
        </div>
      </div>
    </div>
  );
}
