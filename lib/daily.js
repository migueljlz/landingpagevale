// Lo que cambia cada día en la portada: la chica del día y la fila de activas.
// Se calcula en el servidor para que todos vean lo mismo y la página guardada coincida con la del navegador.
import { activeToday } from "./format";
import { chance } from "./similar";

const ROW = 12;
const MIN_ACTIVE = 4; // con menos, la fila se completa con otras chicas y cambia de título

export function dailyPicks(profiles, day) {
  const withPhoto = profiles.filter((p) => p.image && p.image !== "/placeholder.svg");
  if (withPhoto.length < MIN_ACTIVE) return null;
  const shuffled = withPhoto
    .map((p) => ({ p, r: chance(`${day}|${p.id}`) }))
    .sort((a, b) => a.r - b.r)
    .map(({ p }) => p);
  // Chica del día: de preferencia una que publique seguido
  const star = shuffled.find((p) => p.postsPerDay >= 0.5) || shuffled[0];
  const rest = shuffled.filter((p) => p !== star);
  const active = rest.filter(activeToday);
  const enough = active.length >= MIN_ACTIVE;
  const row = (enough ? active : [...active, ...rest.filter((p) => !active.includes(p))]).slice(0, ROW);
  return { title: enough ? "Activas hoy" : "Para hoy", star: star.id, ids: row.map((p) => p.id) };
}
