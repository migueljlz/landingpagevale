import { refreshAllCreators } from "@/lib/creators";
import { refreshPublicPages } from "@/lib/refresh";
import { safe } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { alertCron } from "@/lib/alerts";

export const maxDuration = 300;

// Vercel Cron lo llama cada día: actualiza los datos de Patreon, Fanvue y TikTok y detecta links rotos
export const GET = safe(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return Response.json({ error: "No autorizado" }, { status: 401 });
  try {
    const report = await refreshAllCreators(240_000);
    refreshPublicPages();
    const all = Object.values(report);
    const failed = all.reduce((s, r) => s + (r.failed || 0), 0);
    await audit({ type: "cron_creadoras", detail: `${all.reduce((s, r) => s + r.checked, 0)} revisadas, ${failed} con fallo` });
    if (failed) await alertCron("creadoras", `${failed} páginas no se pudieron revisar. El detalle está en los logs del servidor.`);
    return Response.json(report);
  } catch (e) {
    await alertCron("creadoras", "La revisión diaria no terminó. El detalle está en los logs del servidor.");
    throw e;
  }
});
