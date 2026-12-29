# El Club de Valeria ❤️ — Galería de chicas IA

## Local
```
npm install
npm run dev        # http://localhost:3000  ·  admin: http://localhost:3000/admin
```
Las credenciales están en `.env.local`. En local los datos se guardan en `./data` (incluye perfiles DEMO que puedes borrar desde el admin).

## Subir a Vercel
1. Sube la carpeta a GitHub (`.env.local` y `data/` NO se suben, ya están en `.gitignore`) e impórtala en Vercel.
2. **Settings → Environment Variables**: `ADMIN_USER`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `NEXT_PUBLIC_SITE_NAME` (copia los valores de `.env.local`).
3. **Storage → Create → Blob** y conéctalo al proyecto (imágenes).
4. **Storage → Marketplace → Upstash Redis** y conéctalo (perfiles y clics).
5. Redeploy. Entra a `/admin` y crea tus perfiles.

Vercel no permite guardar archivos en disco, por eso en producción se usan Blob + Redis (ambos con plan gratis).

## Estadísticas de visitas
En Vercel abre tu proyecto → **Analytics** → **Enable** (Web Analytics, gratis). El sitio ya envía las visitas.

## Ficha, vista previa y duplicados
- `/chica/<id>`: ficha de cada chica con sus últimas fotos (leídas de la vista previa pública `t.me/s/usuario`, caché 30 min). Las marcadas como sensibles por Telegram salen borrosas y llevan a Telegram.
- Al compartir el sitio o una ficha se genera una imagen automática (`opengraph-image`).
- Canales con el mismo nombre y apellido o la misma foto de perfil se tratan como la misma chica: solo se muestra el más activo. En `/admin` → **Posibles duplicados** puedes marcar “No es la misma”.

## Sincronización con la carpeta de Telegram
1. `npm run tg:login` → te pide api_id, api_hash, tu número y el código de Telegram. Guarda la sesión en `.env.local`.
   (Usa de preferencia una cuenta secundaria. **TG_SESSION da acceso a esa cuenta: no la compartas.**)
2. Reinicia `npm run dev`, entra a `/admin` y añade cada link `https://t.me/addlist/...` con **➕ Añadir carpeta** (puedes tener varias).
3. En Vercel añade `TG_API_ID`, `TG_API_HASH`, `TG_SESSION` y `CRON_SECRET`. El cron de `vercel.json` corre cada día a las 12 pm de CDMX (18:00 UTC) y sincroniza todas las carpetas; a la 1 pm y 2 pm repasa solo las que fallaron o no alcanzaron a entrar. En el plan gratis de Vercel puede arrancar en cualquier minuto de esa hora (12:00–12:59).

**Si Telegram anula la sesión** (se usó desde dos lugares a la vez): ejecuta `npm run tg:login` en tu computadora, pega el nuevo `TG_SESSION` en Vercel → **Environment Variables** y haz Redeploy. No sincronices en local con esa misma sesión.

Reglas: canal nuevo → se publica; canal que sigue → se actualizan miembros (nombre, descripción y foto solo si no los editaste a mano); canal que ya no está en ninguna carpeta → **se elimina con sus imágenes** (también al quitar una carpeta); si vuelve, entra como nuevo. Si sigue en la carpeta pero se quedó sin foto o sin link público, solo se oculta. Para no borrar por error: si Telegram falla o devuelve la carpeta vacía no se toca nada, y si de golpe faltan más de la mitad de los canales (10 o más) primero se ocultan y se eliminan en la siguiente sincronización si siguen faltando. La galería se ordena por seguidores y muestra al inicio la tarjeta “¿Las quieres a todas?” con los links de cada carpeta (en celular, después de las 4 primeras chicas). El nombre que ve el público se cambia con **Renombrar** en el panel de carpetas.

## Patreon, Fanvue, TikTok e Instagram
En `/admin` → **🔗 Plataformas** elige la plataforma y pega tu lista (uno por línea; el texto que no sea link se ignora). En Patreon, Fanvue y TikTok se leen solos el nombre, la descripción y la foto de la página pública, y aparecen en `/patreon`, `/fanvue` y `/tiktok`. Cada sección sale en el menú cuando tiene al menos una chica visible.
- En TikTok e Instagram también puedes pegar solo `@usuario`.
- **Instagram** no deja leer perfiles sin iniciar sesión: escribe el nombre junto al link (`https://www.instagram.com/usuario | Nombre`) y sube la foto con **📷 Subir foto**. Tampoco se detectan sus links rotos.
- En Fanvue el link se guarda limpio: se quita todo lo que va después de `?` (p. ej. `?free_trial=…`).
- Cada día (cron de `vercel.json`, 16:30 UTC) se vuelven a revisar; lo que edites a mano (nombre, frase, descripción, foto) se respeta.
- Orden: primero las destacadas y luego las que más clics han tenido desde siempre; los empates se resuelven por publicaciones (Patreon) o "me gusta" (Fanvue). En `/patreon` también se puede ordenar por **Publican más**. Fanvue no informa cuántas publicaciones tiene cada una.
- Si una página ya no existe se marca **LINK ROTO** arriba del panel, deja de mostrarse y puedes ocultarla o eliminarla.
- Si la creadora no tiene foto de perfil sale **SIN FOTO** y no se muestra hasta que le subas una con Editar.
- Para añadir otra plataforma: un lector nuevo en `PLATFORMS` de `lib/creators.js` y su nombre en `CREATOR_PLATFORMS`, `CREATOR_KEYS` y `CREATOR_PREFIX` de `lib/store.js`; además su página en `app/`, y su nombre, icono y color en `Gallery`, `Discover`, `CreatorsPanel`, `AdminPanel` y `AdminStats`.

## Caché y buscadores
- Las fotos se sirven en WebP y reducidas con el optimizador de Vercel (`components/Photo.js`, tamaños en `next.config.mjs`); si falla o se agota el cupo, se muestra la original.
- La portada, `/patreon` y las fichas se guardan ya generadas 5 minutos; al guardar algo en el admin o sincronizar se refrescan al momento.
- `/sitemap.xml` lista todas las fichas para Google. Para que use tu dominio propio, define `NEXT_PUBLIC_SITE_URL` (p. ej. `https://tudominio.com`).
- "Tendencia aquí" cuenta los clics de los últimos 7 días (sin bots y uno por persona cada hora).

## Portada, recomendadas y búsqueda
- Arriba de la portada sale la **Chica del día** y la fila **Activas hoy**; cambian solas cada día (`lib/daily.js`). Si hay menos de 4 activas, la fila se completa con otras y se llama **Para hoy**.
- **También te pueden gustar** y Sorpréndeme comparan país, etiquetas, descripción y seguidores (`lib/similar.js`). Mientras más etiquetas y países pongas en el admin, más atinan.
- El buscador ignora acentos y mayúsculas.

## Animaciones
- La foto crece de la tarjeta a la ficha y regresa al volver (`components/PageMotion.js`; Chrome 126+ y Safari 18.2+, en otros navegadores abre normal).
- Tarjetas que suben al bajar la página (`components/motion.js`), brillo mientras carga cada foto (`components/Photo.js`), borde dorado en la Chica del día y corazones al dar "me gusta" en Sorpréndeme (vibra en Android; iPhone no lo permite).
- Se apagan solas si la persona activó "Reducir movimiento" en su teléfono.

## Seguridad del admin

### Login
- **Sin captcha:** tras 5 intentos en 15 minutos desde la misma conexión, se bloquea hasta que pase ese tiempo.
- **Con captcha (Turnstile):** tras 5 fallos de una conexión, o 5 fallos contra un mismo usuario (exista o no), se pide la verificación antes de revisar la contraseña. Tras 10 desde la misma conexión, se bloquea. La cuenta nunca se bloquea. Si Redis falla, se pide siempre.
- Entrar bien reinicia la cuenta. No se guarda la IP, solo una huella que caduca sola.

### Permisos y actividad
- Solo el **súper admin** (el de las variables de entorno) puede crear o eliminar administradores y ver la pestaña **🛡 Actividad**.
- La actividad guarda los últimos 1000 eventos (entradas, cambios, sincronizaciones, errores) con fecha, usuario, país y una huella de la conexión. Nunca contraseñas ni IP.
- Ante un error inesperado el usuario solo ve `Algo salió mal. Código: XXXXXX`. El detalle está en los logs del servidor (Vercel → **Logs**): busca ese código.

### Activar el captcha (Cloudflare Turnstile, gratis)
1. En [dash.cloudflare.com](https://dash.cloudflare.com) → **Turnstile** → **Add widget**, pon tu dominio (p. ej. `tuproyecto.vercel.app`).
2. Copia las claves en Vercel como `NEXT_PUBLIC_TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET_KEY`.
3. **Redeploy** (la clave pública se incluye al construir el sitio). Solo se activa si están las dos.

### Activar los avisos por correo (Resend)
1. Crea una cuenta en [resend.com](https://resend.com) → **API Keys** → **Create API Key**.
2. En Vercel añade `RESEND_API_KEY` y `ALERT_EMAIL` (a dónde llegan los avisos) y haz Redeploy. Opcional: `ALERT_FROM` (remitente, por defecto `onboarding@resend.dev`).
3. Sin un dominio verificado en Resend solo se puede enviar al correo de tu propia cuenta de Resend.

Se avisa cuando: una conexión queda bloqueada por intentos (máx. 1 por hora), un usuario entra desde un país nuevo (el primero no avisa), se crea o elimina un admin, un admin borra 10 o más elementos en 10 minutos, falla una tarea automática o hay 10 o más errores en 10 minutos (máx. 1 por hora).

## Estadísticas del admin
`/admin` está dividido en pestañas. En **📊 Resumen**: visitas, personas, nuevos seguidores y clics de hoy, ayer o 7 días (comparados con el periodo anterior), gráfica de 14 días, podio y perfiles con más clics, destinos (Telegram, Patreon, Fanvue, TikTok, Instagram, carpetas) y fichas más vistas. Los clics de cada carpeta de «¿Las quieres a todas?» están en **📲 Carpetas**.
- **Nuevos seguidores** son los toques al botón de Telegram de los perfiles; Telegram no informa quién se queda en el canal.
- Las visitas las cuenta el propio sitio (`/api/ping`), sin bots ni páginas del admin. Se guardan 16 días en Redis.
- Los días se cuentan con la hora de México; para otra zona define `STATS_TZ` (p. ej. `America/Bogota`).
- **🌎 Tu público**: países, ciudades y teléfono/computadora de hoy, ayer y 7 días. Cada persona cuenta una vez por día; el lugar lo da Vercel según la IP (la IP no se guarda), en local sale "Sin identificar".
- Vercel Analytics sigue activo para ver desde qué sitios llegan las visitas.
