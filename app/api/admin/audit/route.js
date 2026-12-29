import { currentAdmin } from "@/lib/auth";
import { recentEvents } from "@/lib/audit";
import { safe } from "@/lib/errors";

// Actividad reciente: solo para el súper admin
export const GET = safe(async () => {
  const me = await currentAdmin();
  if (!me) return Response.json({ error: "No autorizado" }, { status: 401 });
  if (!me.isSuper) return Response.json({ error: "Solo el súper admin puede ver la actividad" }, { status: 403 });
  // La huella de conexión se queda en el servidor
  const events = (await recentEvents()).map(({ conn, ...e }) => e);
  return Response.json({ events });
});
