import { ImageResponse } from "next/og";
import { getPublicProfiles, SITE_NAME } from "@/lib/publicData";
import { jpegDataUri } from "@/lib/images";

// Imagen que aparece al compartir el link del sitio (WhatsApp, X, Telegram…)
export const alt = SITE_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image() {
  const profiles = await getPublicProfiles().catch(() => []);
  const top = profiles.sort((a, b) => (b.membersCount || 0) - (a.membersCount || 0)).slice(0, 5);
  const photos = (await Promise.all(top.map((p) => jpegDataUri(p.cover || p.image, 360)))).filter(Boolean);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#070b16", color: "#fff" }}>
        <div style={{ display: "flex", height: 440, position: "relative" }}>
          {photos.map((src, i) => (
            <img key={i} src={src} width={240} height={440} style={{ width: 240, height: 440, objectFit: "cover" }} />
          ))}
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 140, display: "flex", backgroundImage: "linear-gradient(180deg, rgba(7,11,22,0), #070b16)" }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", padding: "6px 60px 0" }}>
          <div style={{ fontSize: 80, letterSpacing: -2, lineHeight: 1, display: "flex" }}>{SITE_NAME}</div>
          <div style={{ fontSize: 32, color: "#ffb3cd", marginTop: 14, display: "flex" }}>
            {profiles.length} chicas IA · sus canales de Telegram en un solo lugar
          </div>
        </div>
      </div>
    ),
    { ...size, emoji: "twemoji" },
  );
}
