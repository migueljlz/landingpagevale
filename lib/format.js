// Formatos compartidos por la galería y la ficha
export const compact = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}K` : String(n || 0));
// 7.4 → "7.4/día" · 0.3 → "2/sem" · 0.05 → "2/mes"
export const freq = (d) => (d >= 1 ? `${Math.round(d * 10) / 10}/día` : d * 7 >= 1 ? `${Math.round(d * 7)}/sem` : `${Math.max(1, Math.round(d * 30))}/mes`);
export const activeToday = (p) => p.lastPostAt && Date.now() - new Date(p.lastPostAt).getTime() < 86400_000;
export function fmtHeight(cm) {
  const inches = Math.round(cm / 2.54);
  return `${cm} cm · ${Math.floor(inches / 12)}'${inches % 12}"`;
}
// "12.4K" → 12400 (para perfiles creados a mano)
export const parseMembers = (s) => {
  const m = String(s || "").replace(",", ".").match(/([\d.]+)\s*([KM]?)/i);
  return m ? Math.round(parseFloat(m[1]) * ({ K: 1e3, M: 1e6 }[m[2].toUpperCase()] || 1)) : 0;
};
export function lastPostText(iso) {
  if (!iso) return "";
  const h = (Date.now() - new Date(iso).getTime()) / 3600_000;
  if (h < 1) return "hace minutos";
  if (h < 24) return `hace ${Math.floor(h)} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}
