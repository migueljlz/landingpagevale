// Inicia sesión en Telegram UNA vez y guarda la sesión en .env.local
// Uso:  npm run tg:login
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import readline from "node:readline/promises";
import fs from "node:fs";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => rl.question(q);

const ENV = ".env.local";
const env = fs.existsSync(ENV) ? fs.readFileSync(ENV, "utf8") : "";
const current = (k) => (env.match(new RegExp(`^${k}=(.*)$`, "m")) || [])[1];

const apiId = Number(current("TG_API_ID") || (await ask("api_id (de my.telegram.org): ")).trim());
const apiHash = (current("TG_API_HASH") || (await ask("api_hash: ")).trim());

const client = new TelegramClient(new StringSession(""), apiId, apiHash, { connectionRetries: 3 });
client.setLogLevel("error");
await client.start({
  phoneNumber: async () => (await ask("Tu número con código de país (ej. +5215512345678): ")).trim(),
  phoneCode: async () => (await ask("Código que te llegó a Telegram: ")).trim(),
  password: async () => (await ask("Contraseña de verificación en 2 pasos (si tienes): ")).trim(),
  onError: (e) => console.error("Error:", e.message),
});

const session = client.session.save();
let out = env;
for (const [k, v] of Object.entries({ TG_API_ID: apiId, TG_API_HASH: apiHash, TG_SESSION: session })) {
  const line = `${k}=${v}`;
  out = new RegExp(`^${k}=.*$`, "m").test(out) ? out.replace(new RegExp(`^${k}=.*$`, "m"), line) : `${out.trimEnd()}\n${line}\n`;
}
fs.writeFileSync(ENV, out);
console.log("\n✅ Sesión guardada en .env.local (TG_API_ID, TG_API_HASH, TG_SESSION).");
console.log("   Para Vercel copia esas 3 variables en Settings → Environment Variables.");
await client.disconnect();
rl.close();
process.exit(0);
