import { isAdmin } from "@/lib/auth";
import { addFolder, removeFolder } from "@/lib/telegramSync";
import { refreshPublicPages } from "@/lib/refresh";

export async function POST(req) {
  if (!(await isAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { link } = await req.json().catch(() => ({}));
  try {
    const folders = await addFolder(link);
    refreshPublicPages();
    return Response.json({ folders });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}

export async function DELETE(req) {
  if (!(await isAdmin())) return Response.json({ error: "No autorizado" }, { status: 401 });
  const { slug } = await req.json().catch(() => ({}));
  const res = await removeFolder(slug);
  refreshPublicPages();
  return Response.json(res);
}
