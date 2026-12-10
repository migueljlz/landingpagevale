// Estadísticas del admin a partir de los contadores diarios (visitas y clics)
import { getDailyStats, getProfiles, getCreators, CREATOR_PLATFORMS } from "./store";
import { getFolders } from "./telegramSync";

// Tipo de destino de un clic según su id
export const kindOf = (id) => (id.startsWith("f_") ? "folder" : id.startsWith("pt") ? "patreon" : id.startsWith("fv") ? "fanvue" : "telegram");

const sum = (arr, fn) => arr.reduce((s, x) => s + fn(x), 0);
const clicksBy = (day, kind) => sum(Object.entries(day.clicks), ([id, n]) => (kindOf(id) === kind ? n : 0));

export async function getAdminStats() {
  const [{ days, week, prevWeek }, profiles, folders, ...lists] = await Promise.all([
    getDailyStats(), getProfiles(), getFolders(), ...CREATOR_PLATFORMS.map(getCreators),
  ]);

  // Nombre e imagen de cada id
  const names = new Map();
  for (const p of profiles) names.set(p.id, { name: p.name, image: p.image, kind: "telegram" });
  CREATOR_PLATFORMS.forEach((pl, i) => lists[i].forEach((c) => names.set(c.id, { name: c.name || c.vanity, image: c.image, kind: pl })));
  for (const f of folders) names.set(`f_${f.slug}`, { name: f.title || f.slug, kind: "folder" });

  const perDay = days.map((d) => ({
    date: d.date,
    views: d.visits.all || 0,
    visitors: d.visitors,
    clicks: { telegram: clicksBy(d, "telegram"), patreon: clicksBy(d, "patreon"), fanvue: clicksBy(d, "fanvue"), folder: clicksBy(d, "folder") },
  }));
  const period = (ds, uniques) => ({
    views: sum(ds, (d) => d.views),
    visitors: uniques ?? sum(ds, (d) => d.visitors),
    clicks: sum(ds, (d) => d.clicks.telegram + d.clicks.patreon + d.clicks.fanvue + d.clicks.folder),
    byKind: Object.fromEntries(["telegram", "patreon", "fanvue", "folder"].map((k) => [k, sum(ds, (d) => d.clicks[k])])),
  });

  // Suma de un contador en un rango de días
  const total = (ds, pick) => {
    const out = {};
    for (const d of ds) for (const [k, n] of Object.entries(pick(d))) out[k] = (out[k] || 0) + n;
    return out;
  };
  const week7 = days.slice(0, 7);
  const clicks7 = total(week7, (d) => d.clicks);
  const views7 = total(week7, (d) => Object.fromEntries(Object.entries(d.visits).filter(([k]) => k.startsWith("chica:")).map(([k, n]) => [k.slice(6), n])));
  const clicksToday = days[0].clicks;

  const top = (map, n = 8) =>
    Object.entries(map)
      .filter(([id]) => names.has(id))
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([id, count]) => ({ id, count, ...names.get(id) }));

  return {
    tz: process.env.STATS_TZ || "America/Mexico_City",
    today: period(perDay.slice(0, 1)),
    yesterday: period(perDay.slice(1, 2)),
    week: period(perDay.slice(0, 7), week),
    prevWeek: period(perDay.slice(7, 14), prevWeek),
    perDay: [...perDay].reverse(), // del más antiguo al de hoy (para la gráfica)
    topClicks: top(Object.fromEntries(Object.entries(clicks7).filter(([id]) => kindOf(id) !== "folder"))),
    topClicksToday: top(Object.fromEntries(Object.entries(clicksToday).filter(([id]) => kindOf(id) !== "folder")), 3),
    topViews: top(views7),
    folders: folders.map((f) => {
      const id = `f_${f.slug}`;
      return {
        id, name: f.title || f.slug, link: f.link,
        today: clicksToday[id] || 0,
        yesterday: days[1].clicks[id] || 0,
        week: clicks7[id] || 0,
        twoWeeks: sum(days, (d) => d.clicks[id] || 0),
      };
    }),
  };
}
