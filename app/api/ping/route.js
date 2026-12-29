import { addVisit, CREATOR_PLATFORMS } from "@/lib/store";
import { BOT, deviceOf, placeOf } from "@/lib/audience";
import { logError } from "@/lib/errors";

// Cuenta una visita a una página pública (lo envía components/VisitPing.js al abrir cada página)
export async function POST(req) {
  const ua = req.headers.get("user-agent") || "";
  if (BOT.test(ua)) return new Response(null, { status: 204 });
  const { path, vid, touch } = await req.json().catch(() => ({}));
  if (typeof vid !== "string" || !/^[\w-]{8,40}$/.test(vid)) return new Response(null, { status: 204 });
  const page =
    path === "/" ? "home"
    : ["descubre", ...CREATOR_PLATFORMS].some((s) => path === `/${s}`) ? path.slice(1)
    : /^\/chica\/[\w-]{1,40}$/.test(path || "") ? `chica:${path.split("/")[2]}`
    : null;
  if (page) await addVisit(page, vid, { device: deviceOf(ua, touch === true), ...placeOf(req.headers) }).catch((e) => logError("contar visita", e));
  return new Response(null, { status: 204 });
}
