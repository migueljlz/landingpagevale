import { syncFolder, telegramConfigured, pendingFolders } from "@/lib/telegramSync";
import { refreshPublicPages } from "@/lib/refresh";

export const maxDuration = 300;
const SAFE_MS = 280_000; // margen dentro del límite de 300 s de Vercel

// Vercel Cron lo llama cada día a las 12 pm de CDMX (18:00 UTC) y sincroniza todas las carpetas, una tras otra.
// A la 1 pm y a las 2 pm se repite, pero solo con las que fallaron o no alcanzaron a entrar.
// Vercel envía "Authorization: Bearer CRON_SECRET".
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return Response.json({ error: "No autorizado" }, { status: 401 });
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
      failed.push({ slug, error: e.message });
    }
    longest = Math.max(longest, Date.now() - t);
  }
  if (synced.length) refreshPublicPages();
  return Response.json({ synced, failed, postponed }, { status: failed.length ? 500 : 200 });
}
