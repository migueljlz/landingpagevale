import { isAdmin } from "@/lib/auth";
import { addPatreons } from "@/lib/patreon";

// Añade links (uno por línea). El admin luego lee cada página con /api/admin/patreons/[id] (POST)
export async function POST(req) {
  if (!(await isAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { links } = await req.json().catch(() => ({}));
  return Response.json(await addPatreons(links));
}
