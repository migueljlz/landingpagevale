// Últimas fotos/videos de un canal público, leídas de su vista previa pública (t.me/s/usuario).
// Se guarda en caché 30 min, así no se consulta Telegram en cada visita.
export async function recentMedia(username, max = 6) {
  if (!/^[\w]{4,40}$/.test(username || "")) return [];
  try {
    const r = await fetch(`https://t.me/s/${username}`, {
      next: { revalidate: 1800 },
      headers: { "user-agent": "Mozilla/5.0 (compatible; preview)" },
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return [];
    const html = await r.text();
    const items = [];
    for (const block of html.split('class="tgme_widget_message_wrap').slice(1)) {
      const post = block.match(/data-post="([\w]+\/\d+)"/)?.[1];
      const m = block.match(/class="tgme_widget_message_(photo_wrap|video_thumb)[^"]*"[^>]*background-image:url\('(https:\/\/[^']+)'\)/);
      if (!post || !m) continue;
      items.push({
        url: `https://t.me/${post}`,
        img: m[2],
        video: m[1] === "video_thumb",
        sensitive: /blured/.test(block), // Telegram lo marca como contenido sensible
      });
    }
    return items.reverse().slice(0, max); // la página va de más antiguo a más nuevo
  } catch {
    return [];
  }
}
