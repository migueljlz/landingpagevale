"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Avisa al sitio de cada página vista (para las estadísticas del admin). Sin cookies ni datos personales:
// solo un id aleatorio guardado en este navegador para contar visitantes únicos.
export default function VisitPing() {
  const path = usePathname();
  useEffect(() => {
    if (!path || path.startsWith("/admin")) return;
    let vid;
    try {
      vid = localStorage.getItem("mf_vid");
      if (!vid) { vid = crypto.randomUUID(); localStorage.setItem("mf_vid", vid); }
    } catch {
      return;
    }
    const body = JSON.stringify({ path, vid, touch: navigator.maxTouchPoints > 1 });
    if (!navigator.sendBeacon?.("/api/ping", new Blob([body], { type: "application/json" })))
      fetch("/api/ping", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
  }, [path]);
  return null;
}
