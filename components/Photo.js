"use client";
import { useEffect, useRef, useState } from "react";

// Fotos del sitio (Blob de Vercel o /uploads en local) servidas en WebP y al tamaño que se ve en pantalla.
// Los anchos deben estar en next.config.mjs. Otras fotos (links externos, placeholder) se usan tal cual.
const OWN = /^(\/uploads\/|https:\/\/[\w-]+\.public\.blob\.vercel-storage\.com\/friends\/)[^?]+$/;
export const photoUrl = (src, w) => (OWN.test(src || "") ? `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75` : src);

// Si la versión ligera falla (p. ej. se agota el cupo gratis de Vercel), muestra la foto original
export default function Photo({ src, w = 480, alt = "", className = "", under = false, ...props }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(null); // el src que falló
  const [ready, setReady] = useState(null); // el src que ya se ve (mientras tanto, brillo de carga)
  useEffect(() => {
    // Pudo fallar antes de que React estuviera listo
    const el = ref.current;
    if (el?.complete && el.naturalWidth === 0 && el.currentSrc) setFailed(src);
    else if (el?.complete && el.naturalWidth > 0) setReady(src);
  }, [src]);
  return (
    <img {...props} ref={ref} alt={alt} className={`${className} ${ready === src ? "" : "loading"}`.trim() || undefined}
      style={under ? { backgroundImage: `url("${photoUrl(src, 480)}")`, backgroundSize: "cover", backgroundPosition: "center 20%", animation: "none" } : undefined}
      src={failed === src ? src : photoUrl(src, w)}
      onLoad={() => setReady(src)}
      onError={() => (failed === src ? setReady(src) : setFailed(src))} />
  );
}
