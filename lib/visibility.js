import { duplicateIds } from "./duplicates";
// Reglas de visibilidad compartidas por la galería y el admin
export const INACTIVE_DAYS = 30;
const DAY = 86400_000;

export function isInactive(p) {
  if (!p.activityCheckedAt) return false; // aún sin datos de actividad → se considera activa
  if (!p.lastPostAt) return true; // canal sin ningún post
  return Date.now() - new Date(p.lastPostAt).getTime() > INACTIVE_DAYS * DAY;
}

// null = visible. Si no, el motivo por el que está oculta.
export function hiddenReason(p) {
  if (p.hidden) return p.tg?.noPhoto ? "noPhoto" : p.tg?.noLink ? "noLink" : p.tg?.missing ? "missing" : "manual";
  if (isInactive(p) && !p.showInactive) return "inactive";
  return null;
}

export function daysSince(iso) {
  return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / DAY) : null;
}

// Lo que ve el público: sin ocultas, sin inactivas y sin duplicados (de cada chica, su canal más activo)
export function visibleProfiles(all) {
  const v = all.filter((p) => !hiddenReason(p));
  const dup = duplicateIds(v);
  return v.filter((p) => !dup.has(p.id));
}
