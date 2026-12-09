import { isAdmin } from "@/lib/auth";
import { saveImage } from "@/lib/store";

export async function POST(req) {
  if (!(await isAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!file || typeof file === "string") return Response.json({ error: "Sin archivo" }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return Response.json({ error: "Imagen mayor a 4 MB" }, { status: 400 });
  try {
    return Response.json({ url: await saveImage(file) });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}
