import { refreshAllPatreons } from "@/lib/patreon";
import { refreshPublicPages } from "@/lib/refresh";

export const maxDuration = 300;

// Vercel Cron lo llama cada día: actualiza los datos de cada Patreon y detecta links rotos
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return Response.json({ error: "No autorizado" }, { status: 401 });
  const report = await refreshAllPatreons(240_000);
  refreshPublicPages();
  return Response.json(report);
}
