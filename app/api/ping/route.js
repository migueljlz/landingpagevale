import { addVisit } from "@/lib/store";

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|curl|wget|python|headless|lighthouse/i;

// Cuenta una visita a una página pública (lo envía components/VisitPing.js al abrir cada página)
export async function POST(req) {
  if (BOT.test(req.headers.get("user-agent") || "")) return new Response(null, { status: 204 });
  const { path, vid } = await req.json().catch(() => ({}));
  if (typeof vid !== "string" || !/^[\w-]{8,40}$/.test(vid)) return new Response(null, { status: 204 });
  const page =
    path === "/" ? "home"
    : path === "/patreon" || path === "/fanvue" ? path.slice(1)
    : /^\/chica\/[\w-]{1,40}$/.test(path || "") ? `chica:${path.split("/")[2]}`
    : null;
  if (page) await addVisit(page, vid).catch(() => {});
  return new Response(null, { status: 204 });
}
