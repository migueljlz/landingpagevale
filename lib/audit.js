// Registro de actividad: quién hizo qué y cuándo. Nunca guarda contraseñas ni IP (solo país y una huella).
//  - Vercel: lista mf:audit en Redis   - Local: data/audit.json
import { promises as fs } from "fs";
import path from "path";
import { useRedis, redis } from "./store";
import { attemptKey } from "./auth";
import { logError } from "./errors";

const MAX = 1000;
const FILE = path.join(process.cwd(), "data", "audit.json");
let queue = Promise.resolve(); // en local se escribe de uno en uno para no pisarse

const readLocal = async () => {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch {
    return [];
  }
};

// { type, user, detail, headers }. Nunca lanza.
export async function audit({ type, user = "", detail = "", headers }) {
  try {
    const event = { at: new Date().toISOString(), type, user, detail: String(detail).slice(0, 160) };
    if (headers) {
      event.country = headers.get("x-vercel-ip-country") || "";
      try { event.conn = attemptKey(headers); } catch { /* sin SESSION_SECRET no hay huella */ }
    }
    if (useRedis) {
      const p = (await redis()).pipeline();
      p.lpush("mf:audit", event);
      p.ltrim("mf:audit", 0, MAX - 1);
      await p.exec();
    } else {
      const write = queue.then(async () => {
        const list = [event, ...(await readLocal())].slice(0, MAX);
        await fs.mkdir(path.dirname(FILE), { recursive: true });
        await fs.writeFile(FILE, JSON.stringify(list, null, 2));
      });
      queue = write.catch(() => {});
      await write;
    }
  } catch (e) {
    logError("auditoría", e);
  }
}

// Los más recientes primero
export async function recentEvents(n = 200) {
  if (useRedis) return (await redis()).lrange("mf:audit", 0, n - 1);
  return (await readLocal()).slice(0, n);
}
