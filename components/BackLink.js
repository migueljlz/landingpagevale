"use client";
import { useEffect, useState } from "react";

// "← Galería", o de vuelta a Sorpréndeme si la persona llegó a la ficha desde ahí
export default function BackLink() {
  const [fromDiscover, setFromDiscover] = useState(false);
  useEffect(() => {
    try {
      const u = new URL(document.referrer);
      setFromDiscover(u.origin === location.origin && u.pathname === "/descubre");
    } catch {}
  }, []);
  return <a href={fromDiscover ? "/descubre" : "/"} className="pp-back">← {fromDiscover ? "Seguir viendo" : "Galería"}</a>;
}
