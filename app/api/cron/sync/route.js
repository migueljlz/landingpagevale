import { syncFolder, telegramConfigured, stalestFolder } from "@/lib/telegramSync";
import { refreshPublicPages } from "@/lib/refresh";

export const maxDuration = 300;

// Vercel Cron lo llama cada día y sincroniza la carpeta que lleva más tiempo sin actualizarse.
// Con 3 carpetas, cada una se refresca cada 3 días. Vercel envía "Authorization: Bearer CRON_SECRET".
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return Response.json({ error: "No autorizado" }, { status: 401 });
  const folder = await stalestFolder();
  if (!folder || !telegramConfigured()) return Response.json({ skipped: "Sin carpetas o sin credenciales de Telegram" });
  try {
    const res = await syncFolder(folder.slug);
    refreshPublicPages();
    return Response.json(res);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
