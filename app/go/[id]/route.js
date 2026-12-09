import { getProfile, addClick } from "@/lib/store";

// Cuenta el clic y redirige al canal de Telegram
export async function GET(req, { params }) {
  const { id } = await params;
  const p = await getProfile(id);
  if (!p || p.hidden) return Response.redirect(new URL("/", req.url), 302);
  await addClick(id).catch(() => {});
  return Response.redirect(p.telegram, 302);
}
