// Errores: el usuario solo ve mensajes pensados para él; el detalle técnico se queda en los logs del servidor.
import crypto from "crypto";
import { unstable_rethrow } from "next/navigation";

// Mensaje que sí se puede enseñar tal cual
export class UserError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Los errores de Redis traen el comando completo (con datos guardados): se quita antes de escribir en logs
const clean = (s) => String(s || "").replace(/command was:.*$/gm, "command was: [oculto]");

export function logError(where, e, code) {
  console.error(JSON.stringify({ level: "error", code, where, message: clean(e?.message || e), stack: clean(e?.stack) }));
}

// Qué responder ante un error. Los inesperados se registran con un código para encontrarlos después.
export async function report(e, where, req) {
  if (e instanceof UserError) return { error: e.message, status: e.status };
  const code = crypto.randomBytes(3).toString("hex").toUpperCase();
  logError(where, e, code);
  // Se cargan aquí para que este archivo no dependa del almacenamiento (que también lo usa)
  const [{ audit }, { countError }, { currentAdmin }] = await Promise.all([import("./audit"), import("./alerts"), import("./auth")]);
  const me = await currentAdmin().catch(() => null);
  await audit({ type: "error", user: me?.username, detail: `${where} · código ${code}`, headers: req?.headers });
  await countError();
  return { error: `Algo salió mal. Código: ${code}`, status: 500 };
}

// Envuelve una ruta de la API: cualquier error sale como { error } sin detalles técnicos
export const safe = (handler) => async (req, ctx) => {
  try {
    return await handler(req, ctx);
  } catch (e) {
    unstable_rethrow(e); // redirect, notFound y avisos de ruta dinámica de Next no son errores
    const { error, status } = await report(e, `${req.method} ${new URL(req.url).pathname}`, req);
    return Response.json({ error }, { status });
  }
};

export const readBody = async (req) => (await req.json().catch(() => null)) || {};
