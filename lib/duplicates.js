// Detecta canales de la misma chica: mismo nombre y apellido, o la misma foto de perfil.
// En la galería solo se muestra el más activo de cada grupo; el admin puede marcar "no es la misma".

const FILLER = new Set([
  "vip", "free", "gratis", "oficial", "official", "private", "privado", "priv", "canal", "channel",
  "ai", "ia", "xxx", "premium", "hot", "the", "la", "de", "del", "y", "and", "real", "only", "backup",
]);

// "Daniela Torres ❤️" y "Daniela Torres 💕" → "daniela torres". Un solo nombre ("Valeria") no basta.
export function nameKey(name) {
  const words = String(name || "")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/).filter((w) => w.length >= 2 && !FILLER.has(w));
  return words.length >= 2 ? `${words[0]} ${words[1]}` : null;
}

function hamming(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) { d += x & 1; x >>= 1; }
  }
  return d;
}
const SAME_PHOTO = 4; // bits distintos (de 64) para considerar que es la misma foto

const score = (p) => [p.postsPerDay || 0, p.avgViews || 0, p.membersCount || 0];
const better = (a, b) => {
  const [x, y] = [score(a), score(b)];
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return a.id < b.id;
};

// Recibe los perfiles visibles. Devuelve los grupos [{ keep, others: [...] , why }]
export function duplicateGroups(profiles) {
  const list = profiles.filter((p) => !p.notDuplicate);
  const parent = new Map(list.map((p) => [p.id, p.id]));
  const why = new Map();
  const find = (id) => (parent.get(id) === id ? id : find(parent.get(id)));
  const join = (a, b, reason) => {
    const [ra, rb] = [find(a.id), find(b.id)];
    if (ra !== rb) parent.set(rb, ra);
    why.set(a.id, why.get(a.id) || reason);
    why.set(b.id, why.get(b.id) || reason);
  };

  const byName = new Map();
  for (const p of list) {
    const k = nameKey(p.name);
    if (!k) continue;
    if (byName.has(k)) join(byName.get(k), p, "name");
    else byName.set(k, p);
  }
  const hashed = list.filter((p) => p.tg?.phash);
  for (let i = 0; i < hashed.length; i++)
    for (let j = i + 1; j < hashed.length; j++)
      if (hamming(hashed[i].tg.phash, hashed[j].tg.phash) <= SAME_PHOTO) join(hashed[i], hashed[j], "photo");

  const groups = new Map();
  for (const p of list) {
    const r = find(p.id);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(p);
  }
  return [...groups.values()]
    .filter((g) => g.length > 1)
    .map((g) => {
      const keep = g.reduce((a, b) => (better(a, b) ? a : b));
      return { keep, others: g.filter((p) => p !== keep), why: g.some((p) => why.get(p.id) === "name") ? "name" : "photo" };
    });
}

// Ids que se ocultan por ser duplicados de otro canal más activo
export function duplicateIds(profiles) {
  return new Set(duplicateGroups(profiles).flatMap((g) => g.others.map((p) => p.id)));
}
