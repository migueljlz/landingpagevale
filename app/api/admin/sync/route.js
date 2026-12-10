import { isAdmin } from "@/lib/auth";
import { syncFolder } from "@/lib/telegramSync";
import { refreshPublicPages } from "@/lib/refresh";

export const maxDuration = 300;

// Sincroniza UNA carpeta (el admin llama una vez por carpeta, en orden)
export async function POST(req) {
  if (!(await isAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { slug } = await req.json().catch(() => ({}));
  try {
    const res = await syncFolder(slug);
    refreshPublicPages();
    return Response.json(res);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}
