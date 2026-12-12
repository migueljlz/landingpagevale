"use client";
import { useEffect, useRef } from "react";

// Quien pidió menos movimiento en su teléfono no ve animaciones
export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Las tarjetas suben suavemente al aparecer mientras se baja. Nunca quedan ocultas: si algo falla, solo no se animan.
export function useRise(selector, deps) {
  const io = useRef(null);
  const known = useRef(null);
  useEffect(() => {
    if (calm() || !Element.prototype.animate) return;
    const first = new WeakSet(); // ya recibieron su primer aviso
    known.current = new WeakSet();
    io.current = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const initial = !first.has(target);
        first.add(target);
        if (!isIntersecting) continue;
        io.current?.unobserve(target);
        if (initial) continue; // ya estaba a la vista al cargar
        const right = target.offsetLeft > target.parentElement.clientWidth / 3;
        target.animate(
          [{ opacity: 0, translate: "0 28px", scale: ".97" }, { opacity: 1, translate: "0 0", scale: "1" }],
          { duration: 420, delay: right ? 70 : 0, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" },
        );
      }
    });
    return () => { io.current?.disconnect(); io.current = null; };
  }, []);
  useEffect(() => {
    if (!io.current) return;
    for (const el of document.querySelectorAll(selector)) {
      if (known.current.has(el)) continue;
      known.current.add(el);
      io.current.observe(el);
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
