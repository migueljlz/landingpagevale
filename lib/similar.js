// Qué tan parecidas son dos chicas (ficha → "También te pueden gustar" y Sorpréndeme)
import { norm } from "./text";

// Palabras que aparecen en casi todas las descripciones y no dicen nada de la chica
const STOP = new Set((
  "para como esta este estas todo todos todas sobre desde donde quien porque cuando aqui mucho muchas muchos solo " +
  "with your this that from have more just about here what will there where " +
  "contenido exclusivo exclusiva exclusive content canal channel telegram oficial official mensaje mensajes privado privados privada " +
  "fotos videos photos bienvenido bienvenida bienvenidos welcome espacio redes sociales subo https"
).split(" "));

export const words = (t) => new Set((norm(t).match(/[a-z]{5,}/g) || []).filter((w) => !STOP.has(w)));

// Prepara un perfil para compararlo (se hace una sola vez por perfil)
export const comparable = (p, platform = "telegram") => ({
  platform,
  country: p.country || "",
  tags: p.tags || [],
  members: p.members || 0,
  words: words(`${p.bio || ""} ${p.name}`),
});

// Cuenta país, etiquetas, palabras de la descripción, plataforma y tamaño de audiencia
export function similarity(a, b) {
  let s = 0;
  if (a.country && a.country === b.country) s += 3;
  s += 2 * a.tags.filter((t) => b.tags.includes(t)).length;
  let common = 0;
  for (const w of a.words) if (b.words.has(w)) common++;
  s += Math.min(common, 3);
  if (a.platform === b.platform) s += 1;
  if (a.members && b.members) s += Math.max(0, 1 - Math.abs(Math.log10(a.members) - Math.log10(b.members)) / 2);
  return s;
}

// Número fijo entre 0 y 1 para un texto: "azar" que no cambia entre visitas (sirve para rotar cosas por día)
export function chance(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Las más parecidas a p. El azar del día desempata: cada ficha recomienda a chicas distintas y la lista cambia a diario.
export function recommend(p, all, day, n = 8) {
  const prep = (x) => comparable({ ...x, members: x.membersCount });
  const me = prep(p);
  return all
    .filter((x) => x.id !== p.id)
    .map((x) => ({ x, s: similarity(me, prep(x)) + 1.5 * chance(`${day}|${p.id}|${x.id}`) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map(({ x }) => x);
}
