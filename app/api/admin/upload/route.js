import { currentAdmin } from "@/lib/auth";
import { saveImage } from "@/lib/store";
import { safe } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = safe(async (req) => {
  const me = await currentAdmin();
  if (!me) return Response.json({ error: "No autorizado" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!file || typeof file === "string") return Response.json({ error: "Sin archivo" }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return Response.json({ error: "Imagen mayor a 4 MB" }, { status: 400 });
  const url = await saveImage(file);
  await audit({ type: "foto_subida", user: me.username, detail: url.split("/").pop(), headers: req.headers });
  return Response.json({ url });
});
