import { isAdmin } from "@/lib/auth";
import { addFolder, removeFolder } from "@/lib/telegramSync";

export async function POST(req) {
  if (!(await isAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { link } = await req.json().catch(() => ({}));
  try {
    return Response.json({ folders: await addFolder(link) });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}

export async function DELETE(req) {
  if (!(await isAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { slug } = await req.json().catch(() => ({}));
  return Response.json(await removeFolder(slug));
}
