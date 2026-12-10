import { getProfile, addClick } from "@/lib/store";

// Cuenta el clic y redirige al canal de Telegram (o a un post concreto con ?post=123)
export async function GET(req, { params }) {
  const { id } = await params;
  const p = await getProfile(id);
  if (!p || p.hidden) return Response.redirect(new URL("/", req.url), 302);
  await addClick(id).catch(() => {});
  const post = new URL(req.url).searchParams.get("post");
  const base = p.telegram.replace(/\/$/, "");
  return Response.redirect(/^\d{1,9}$/.test(post || "") ? `${base}/${post}` : p.telegram, 302);
}
