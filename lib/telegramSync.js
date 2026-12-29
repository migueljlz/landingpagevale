// Sincroniza la galería con una o varias carpetas compartidas de Telegram (t.me/addlist/...)
//  - Canal nuevo                       → se publica con nombre, descripción, foto, URL y miembros
//  - Canal que sigue                   → se actualizan miembros/URL; nombre, descripción y foto solo si no los editaste a mano
//  - Canal que ya no está en NINGUNA carpeta → se elimina con sus imágenes. Si vuelve, entra como nuevo.
//  - Canal que sigue en la carpeta pero se quedó sin foto o sin link público → se oculta y reaparece solo
// Borrar no tiene vuelta atrás, así que no se borra nada si Telegram falla o devuelve la carpeta vacía, y si de golpe
// faltan más de la mitad de los canales, primero se ocultan y se borran solo si la siguiente sincronización lo confirma.
import {
  getProfiles, saveProfiles, saveImage, deleteImage, updateSettings, getSettings, cleanupOrphanImages, purgeProfiles,
} from "./store";
import { loadImage, photoHash } from "./images";
import { UserError, logError, report as reportError } from "./errors";

const PLACEHOLDER = "/placeholder.svg";
const MASS_DROP = 10; // a partir de cuántos canales cuenta como "faltan de golpe"
const TIME_BUDGET_MS = 240_000; // deja margen dentro del límite de 300 s de Vercel

export function telegramConfigured() {
  return Boolean(process.env.TG_API_ID && process.env.TG_API_HASH && process.env.TG_SESSION);
}

export function slugFromLink(link) {
  const m = String(link || "").match(/addlist\/([\w-]+)/);
  return m ? m[1] : null;
}

export function fmtMembers(n) {
  if (!n) return "";
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Lee los últimos posts y calcula: fecha del último post, posts por día y vistas promedio
async function readActivity(client, ch) {
  const msgs = (await client.getMessages(ch, { limit: 60 })).filter((m) => m.className === "Message");
  const checked = { activityCheckedAt: new Date().toISOString() };
  if (!msgs.length) return { ...checked, lastPostAt: null, postsPerDay: 0, avgViews: 0 };
  // Un álbum (varias fotos juntas) cuenta como UN post
  const byPost = new Map();
  for (const m of msgs) {
    const key = m.groupedId ? `g${m.groupedId}` : `m${m.id}`;
    const cur = byPost.get(key) || { date: 0, views: 0 };
    byPost.set(key, { date: Math.max(cur.date, m.date), views: Math.max(cur.views, m.views || 0) });
  }
  const posts = [...byPost.values()].sort((a, b) => b.date - a.date);
  const now = Date.now() / 1000;
  const in30 = posts.filter((x) => now - x.date < 30 * 86400);
  let postsPerDay;
  if (msgs.length >= 60 && in30.length === posts.length) {
    // todos los posts leídos caben en 30 días → se estima con el periodo que cubren
    postsPerDay = posts.length / Math.max(1, (now - posts[posts.length - 1].date) / 86400);
  } else postsPerDay = in30.length / 30;
  // Vistas: posts de más de 1 día (las vistas de posts recientes aún están subiendo)
  const settled = posts.filter((x) => now - x.date > 86400).slice(0, 20);
  const sample = settled.length ? settled : posts.slice(0, 20);
  const avgViews = Math.round(sample.reduce((s, x) => s + x.views, 0) / sample.length);
  return {
    ...checked,
    lastPostAt: new Date(posts[0].date * 1000).toISOString(),
    postsPerDay: Math.round(postsPerDay * 100) / 100,
    avgViews,
  };
}

/* ---------- Carpetas guardadas ---------- */
// Nombre que ve el público en "¿Las quieres a todas?": el que pongas en el admin (label), si no uno de estos,
// y si no el de Telegram. La sincronización solo cambia el de Telegram (title).
const DEFAULT_LABELS = {
  "Q86-3pjrGxM1NzBh": "Las más activas",
  apy9ILqa4X0wZjlh: "Más chicas por descubrir",
};
export const folderLabel = (f) => f.label || DEFAULT_LABELS[f.slug] || f.title || "";

export async function renameFolder(slug, label) {
  const folders = await getFolders();
  const f = folders.find((x) => x.slug === slug);
  if (!f) throw new UserError("Esa carpeta no está añadida");
  f.label = String(label || "").trim().slice(0, 40);
  await saveFolders(folders);
  return folders;
}

export async function getFolders() {
  const s = await getSettings();
  if (s.folders) return s.folders;
  // compatibilidad con la versión de una sola carpeta
  const slug = slugFromLink(s.folderLink);
  return slug ? [{ slug, link: `https://t.me/addlist/${slug}`, title: s.lastSync?.folder || "", total: s.lastSync?.total || 0, lastSync: s.lastSync || null }] : [];
}

async function saveFolders(folders) {
  await updateSettings({ folders, folderLink: null, lastSync: null });
}

export async function addFolder(link) {
  const slug = slugFromLink(link);
  if (!slug) throw new UserError("El link debe ser del tipo https://t.me/addlist/XXXX");
  const folders = await getFolders();
  if (folders.some((f) => f.slug === slug)) throw new UserError("Esa carpeta ya está añadida");
  folders.push({ slug, link: `https://t.me/addlist/${slug}`, title: "", total: 0, lastSync: null });
  await saveFolders(folders);
  return folders;
}

// Quita una carpeta: sus canales que no estén en otra carpeta se eliminan con sus imágenes
export async function removeFolder(slug) {
  const { syncLockUntil } = await getSettings();
  if (syncLockUntil && syncLockUntil > Date.now()) throw new UserError("Hay una sincronización en curso, espera un par de minutos");
  const folders = (await getFolders()).filter((f) => f.slug !== slug);
  await saveFolders(folders);
  const profiles = await getProfiles();
  const gone = [], rest = [];
  for (const p of profiles) {
    const was = p.tg?.folders?.includes(slug);
    if (was) p.tg.folders = p.tg.folders.filter((x) => x !== slug);
    (was && !p.tg.folders.length ? gone : rest).push(p);
  }
  await saveProfiles(rest);
  await purgeProfiles(gone, rest);
  return { folders, removed: gone.length };
}

// Hora de la sincronización diaria: 12 pm de CDMX = 18:00 UTC (México ya no cambia de horario). Igual que en vercel.json.
const DAILY_SYNC_UTC_HOUR = 18;

// Para el cron diario: carpetas sin una sincronización correcta desde las últimas 12 pm, primero la más antigua
export async function pendingFolders(now = Date.now()) {
  const noon = new Date(now);
  noon.setUTCHours(DAILY_SYNC_UTC_HOUR, 0, 0, 0);
  if (noon.getTime() > now) noon.setUTCDate(noon.getUTCDate() - 1);
  const at = (f) => new Date(f.lastSync?.at || 0).getTime();
  return (await getFolders()).filter((f) => !f.lastSync?.ok || at(f) < noon.getTime()).sort((a, b) => at(a) - at(b));
}

/* ---------- Sincronizar UNA carpeta ---------- */
export async function syncFolder(slug) {
  if (!telegramConfigured()) throw new Error("Faltan TG_API_ID, TG_API_HASH o TG_SESSION (ejecuta npm run tg:login)");
  const folders = await getFolders();
  const folder = folders.find((f) => f.slug === slug);
  if (!folder) throw new UserError("Esa carpeta no está añadida");

  // Evita dos sincronizaciones al mismo tiempo (duplicarían fotos)
  const { syncLockUntil } = await getSettings();
  if (syncLockUntil && syncLockUntil > Date.now()) throw new UserError("Ya hay una sincronización en curso, espera un par de minutos");
  await updateSettings({ syncLockUntil: Date.now() + 310_000 });

  const { TelegramClient, Api } = await import("telegram");
  const { StringSession } = await import("telegram/sessions/index.js");
  const client = new TelegramClient(new StringSession(process.env.TG_SESSION), Number(process.env.TG_API_ID), process.env.TG_API_HASH, {
    connectionRetries: 3,
  });
  client.setLogLevel("error");
  const started = Date.now();
  const report = { added: [], updated: 0, removed: [], hidden: [], held: 0, restored: [], noPhoto: [], inactive: 0, photosPending: 0, folder: "", total: 0 };

  const finish = async (lastSync, extra = {}) => {
    const fresh = await getFolders();
    const f = fresh.find((x) => x.slug === slug);
    if (f) Object.assign(f, extra, { lastSync });
    await updateSettings({ folders: fresh, folderLink: null, lastSync: null });
  };

  try {
    await client.connect();
    const invite = await client.invoke(new Api.chatlists.CheckChatlistInvite({ slug }));
    report.folder = invite.title?.text ?? invite.title ?? "";
    const channels = (invite.chats || []).filter((c) => c.className === "Channel");
    report.total = channels.length;
    if (!channels.length) throw new UserError("Telegram devolvió la carpeta vacía; por seguridad no se cambió nada");
    // Todo lo que sigue en la carpeta, aunque no se pueda publicar (sin foto, sin link público, vetado…)
    const inFolder = new Set([
      ...(invite.chats || []).map((c) => c.id),
      ...[...(invite.peers || []), ...(invite.missingPeers || []), ...(invite.alreadyPeers || [])].map((x) => x.channelId),
    ].filter(Boolean).map(String));

    const profiles = await getProfiles();
    const hiddenAtStart = new Map(profiles.map((p) => [p.id, p.hidden]));
    const seen = new Set();
    const noPhotoIds = new Set(), noLinkIds = new Set();

    for (const ch of channels) {
      const id = ch.id.toString();
      const username = ch.username || ch.usernames?.find((u) => u.active)?.username;
      if (!username) { noLinkIds.add(id); continue; } // sin usuario público no hay URL
      // Sin foto de perfil en Telegram → no se publica (o se oculta si ya estaba), salvo que tenga foto adicional
      if (!ch.photo?.photoId && !profiles.find((x) => x.tg?.id === id)?.cover) {
        report.noPhoto.push(ch.title);
        noPhotoIds.add(id);
        continue;
      }
      seen.add(id);

      let about = "", members = ch.participantsCount || 0;
      try {
        const full = await client.invoke(new Api.channels.GetFullChannel({ channel: ch }));
        about = (full.fullChat.about || "").trim();
        members = full.fullChat.participantsCount || members;
      } catch {}
      let act = null;
      try { act = await readActivity(client, ch); } catch {}
      await sleep(200);

      const photoId = ch.photo?.photoId?.toString() || "";
      const url = `https://t.me/${username}`;
      let p = profiles.find((x) => x.tg?.id === id) || profiles.find((x) => x.telegram?.toLowerCase().replace(/\/$/, "") === url.toLowerCase());

      // Foto: solo se descarga si cambió (y si queda tiempo)
      let newImage = null, photoBuf = null;
      const needsPhoto = photoId && (!p || (p.tg?.photoId !== photoId && (!p.tg || p.image === p.tg.image)));
      if (needsPhoto) {
        if (Date.now() - started < TIME_BUDGET_MS) {
          try {
            const buf = await client.downloadProfilePhoto(ch, { isBig: true });
            if (buf?.length) photoBuf = buf;
            if (buf?.length) newImage = await saveImage(new File([buf], "tg.jpg", { type: "image/jpeg" }));
          } catch (e) { logError(`foto del canal ${id}`, e); }
        } else report.photosPending++;
      }

      if (!p) {
        p = {
          id: profiles.some((x) => x.id === `tg${id.slice(-8)}`) ? `tg${id}` : `tg${id.slice(-8)}`,
          createdAt: new Date().toISOString(),
          name: ch.title,
          telegram: url,
          image: newImage || PLACEHOLDER,
          bio: about,
          age: null, heightCm: null, country: "", tags: [], photos: null,
          access: "free", featured: false, hidden: false,
          source: "telegram",
        };
        profiles.unshift(p);
        report.added.push(ch.title);
      } else {
        const prev = p.tg || {};
        if (!prev.title || p.name === prev.title) p.name = ch.title;
        if (!p.tg || p.bio === (prev.about || "")) p.bio = about;
        if (newImage) {
          if (p.image && p.image !== PLACEHOLDER && p.image === prev.image) await deleteImage(p.image);
          p.image = newImage;
        }
        p.telegram = url;
        p.source = "telegram";
        if (prev.missing || prev.noPhoto || prev.noLink) {
          if (prev.hiddenBySync) p.hidden = false;
          report.restored.push(p.name);
        }
        report.updated++;
      }
      p.members = fmtMembers(members);
      p.membersCount = members;
      if (act) Object.assign(p, act);
      // Huella de la foto de Telegram (para detectar la misma chica en dos canales)
      let phash = photoBuf ? await photoHash(photoBuf) : p.tg?.phash || null;
      if (!phash && Date.now() - started < TIME_BUDGET_MS) phash = await photoHash(await loadImage(p.tg?.image || p.image));
      p.tg = {
        id, username, title: ch.title, about, phash,
        photoId: newImage || !needsPhoto ? photoId : p.tg?.photoId || "",
        image: newImage || (p.tg?.image ?? p.image),
        folders: [...new Set([...(p.tg?.folders || []), slug])],
        missing: false, hiddenBySync: false, noPhoto: false, noLink: false,
        syncedAt: new Date().toISOString(),
      };
    }

    // Siguen en la carpeta pero no se pueden publicar: se ocultan hasta que vuelvan a tener foto o link
    for (const p of profiles) {
      const noPhoto = noPhotoIds.has(p.tg?.id), noLink = noLinkIds.has(p.tg?.id);
      if (!noPhoto && !noLink) continue;
      const already = p.tg.missing || p.tg.noPhoto || p.tg.noLink;
      if (!already) {
        p.tg.hiddenBySync = !p.hidden;
        p.hidden = true;
        report.hidden.push(p.name);
      }
      Object.assign(p.tg, { noPhoto, noLink, missing: false, folders: [...new Set([...(p.tg.folders || []), slug])] });
    }

    // Los que salieron de ESTA carpeta: se eliminan si ya no están en ninguna otra
    const known = profiles.filter((p) => hiddenAtStart.has(p.id) && p.tg?.folders?.includes(slug));
    const left = known.filter((p) => !inFolder.has(p.tg.id));
    const hold = left.length >= MASS_DROP && left.length > known.length / 2 && !folder.massDrop;
    const removed = new Set();
    for (const p of left) {
      if (hold) {
        if (!p.tg.missing) {
          if (!p.tg.noPhoto && !p.tg.noLink) p.tg.hiddenBySync = !p.hidden;
          p.tg.missing = true;
          p.hidden = true;
        }
        report.held++;
        continue;
      }
      p.tg.folders = p.tg.folders.filter((x) => x !== slug);
      if (!p.tg.folders.length) removed.add(p.id);
    }
    // Los que versiones anteriores dejaron ocultos por estar fuera de todas las carpetas
    for (const p of profiles)
      if (p.tg?.missing && !p.tg.folders?.length && !p.tg.noPhoto && !inFolder.has(p.tg.id)) removed.add(p.id);
    report.removed = profiles.filter((p) => removed.has(p.id)).map((p) => p.name);

    const { isInactive } = await import("./visibility");
    report.inactive = profiles.filter((p) => p.tg?.folders?.includes(slug) && isInactive(p)).length;
    // La sincronización tarda 1-2 min: si alguien editó perfiles mientras tanto, conserva sus cambios
    // y aplica encima solo los campos que maneja la sincronización.
    const SYNC_FIELDS = ["name", "bio", "image", "telegram", "members", "membersCount", "tg", "source",
      "lastPostAt", "postsPerDay", "avgViews", "activityCheckedAt"];
    const synced = new Map(profiles.map((p) => [p.id, p]));
    const fresh = await getProfiles();
    const merged = fresh.filter((f) => !removed.has(f.id)).map((f) => {
      const sp = synced.get(f.id);
      if (!sp || !hiddenAtStart.has(f.id)) return f;
      const out = { ...f };
      for (const k of SYNC_FIELDS) if (k in sp) out[k] = sp[k];
      if (sp.hidden !== hiddenAtStart.get(f.id)) out.hidden = sp.hidden; // solo si la sync lo cambió
      return out;
    });
    const freshIds = new Set(fresh.map((f) => f.id));
    const newOnes = profiles.filter((p) => !hiddenAtStart.has(p.id) && !freshIds.has(p.id));
    const finalList = [...newOnes, ...merged];
    await saveProfiles(finalList);
    await purgeProfiles(fresh.filter((f) => removed.has(f.id)), finalList);
    report.orphansRemoved = await cleanupOrphanImages().catch((e) => { logError("limpiar imágenes", e); return 0; });
    const lastSync = { at: new Date().toISOString(), ok: true, ...report };
    await finish(lastSync, { title: report.folder, total: report.total, massDrop: hold });
    return lastSync;
  } catch (e) {
    const SESSION_DEAD = ["AUTH_KEY_DUPLICATED", "AUTH_KEY_UNREGISTERED", "SESSION_REVOKED", "USER_DEACTIVATED"];
    const known = e.errorMessage === "INVITE_SLUG_EXPIRED" ? "El link de la carpeta expiró o no existe"
      : SESSION_DEAD.includes(e.errorMessage) ? "Telegram anuló la sesión: hay que renovarla (ver README, “Sincronización con la carpeta de Telegram”)."
        : null;
    if (known) logError(`sincronizar ${slug}`, e);
    const { error, status } = await reportError(known ? new UserError(known) : e, `sincronizar ${slug}`);
    await finish({ at: new Date().toISOString(), ok: false, error }).catch((x) => logError("guardar resultado de sincronización", x));
    throw new UserError(error, status);
  } finally {
    await updateSettings({ syncLockUntil: 0 });
    await client.disconnect().catch(() => {});
    await client.destroy?.().catch?.(() => {});
  }
}
