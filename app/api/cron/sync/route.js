import { syncFolder, telegramConfigured, pendingFolders } from "@/lib/telegramSync";
import { refreshPublicPages } from "@/lib/refresh";
import { safe, report } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { alertCron } from "@/lib/alerts";

export const maxDuration = 300;
const SAFE_MS = 280_000; // margen dentro del límite de 300 s de Vercel

// Vercel Cron lo llama cada día a las 12 pm de CDMX (18:00 UTC) y sincroniza todas las carpetas, una tras otra.
// A la 1 pm y a las 2 pm se repite, pero solo con las que fallaron o no alcanzaron a entrar.
// Vercel envía "Authorization: Bearer CRON_SECRET".
export const GET = safe(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return Response.json({ error: "No autorizado" }, { status: 401 });
  try {
    return await syncPending();
  } catch (e) {
    await alertCron("sincronización", "La sincronización diaria no terminó. El detalle está en los logs del servidor.");
    throw e;
  }
});

async function syncPending() {
  if (!telegramConfigured()) return Response.json({ skipped: "Sin credenciales de Telegram" });

  const folders = await pendingFolders();
  const started = Date.now();
  const synced = [], failed = [], postponed = [];
  let longest = 0;
  for (const { slug } of folders) {
    // Si la siguiente podría no terminar a tiempo, se deja para el próximo repaso
    if (Date.now() - started + longest * 1.3 > SAFE_MS || (longest && Date.now() - started > SAFE_MS / 2)) {
      postponed.push(slug);
      continue;
    }
    const t = Date.now();
    try {
      synced.push({ slug, ...(await syncFolder(slug)) });
    } catch (e) {
      failed.push({ slug, error: (await report(e, `sincronizar ${slug}`)).error });
    }
    longest = Math.max(longest, Date.now() - t);
  }
  if (synced.length) refreshPublicPages();
  if (folders.length) await audit({ type: "cron_sync", detail: `${synced.length} carpetas bien, ${failed.length} con fallo, ${postponed.length} pendientes` });
  if (failed.length) await alertCron("sincronización", `Fallaron carpetas:\n${failed.map((f) => `${f.slug}: ${f.error}`).join("\n")}`);
  return Response.json({ synced, failed, postponed }, { status: failed.length ? 500 : 200 });
}
