import { getProfile, findCreator, addClick } from "@/lib/store";
import { getFolders } from "@/lib/telegramSync";
import { BOT } from "@/lib/audience";
import { logError } from "@/lib/errors";

const COOKIE = "mf_clk";

// Cuenta el clic y redirige al canal de Telegram (o a un post concreto con ?post=123) a su página de Patreon, Fanvue, TikTok o Instagram, o a una carpeta de Telegram
export async function GET(req, { params }) {
  const { id } = await params;
  let target = null;
  // f_<slug> = botón de una carpeta de la tarjeta "¿Las quieres a todas?"
  const p = id.startsWith("f_") ? null : await getProfile(id);
  if (id.startsWith("f_")) {
    const f = (await getFolders()).find((x) => `f_${x.slug}` === id);
    if (f) target = f.link;
  } else if (p && !p.hidden) {
    const post = new URL(req.url).searchParams.get("post");
    const base = p.telegram.replace(/\/$/, "");
    target = /^\d{1,9}$/.test(post || "") ? `${base}/${post}` : p.telegram;
  } else if (!p) {
    const c = await findCreator(id);
    if (c && !c.hidden) target = c.url;
  }
  if (!target) return Response.redirect(new URL("/", req.url), 302);

  // Un clic por persona y perfil cada hora; los bots y las vistas previas de links no cuentan
  const seen = (req.headers.get("cookie") || "").match(new RegExp(`${COOKIE}=([\\w.-]*)`))?.[1]?.split(".").filter(Boolean) || [];
  const res = new Response(null, { status: 302, headers: { Location: target } });
  if (!BOT.test(req.headers.get("user-agent") || "") && !seen.includes(id)) {
    await addClick(id).catch((e) => logError("contar clic", e));
    const next = [id, ...seen].slice(0, 40).join(".");
    res.headers.append("Set-Cookie", `${COOKIE}=${next}; Path=/go; Max-Age=3600; HttpOnly; SameSite=Lax`);
  }
  return res;
}
