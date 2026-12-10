import { getPublicPatreons, SITE_NAME } from "@/lib/publicData";
import Gallery from "@/components/Gallery";

export const revalidate = 300;

const DESC = "Las chicas IA con Patreon: fotos y contenido exclusivo, todas en un solo lugar.";
export const metadata = {
  title: `Patreon · ${SITE_NAME}`,
  description: DESC,
  openGraph: { title: `Patreon · ${SITE_NAME}`, description: DESC },
  alternates: { canonical: "/patreon" },
};

export default async function PatreonPage() {
  const patreons = await getPublicPatreons();
  return <Gallery profiles={patreons} siteName={SITE_NAME} platform="patreon" />;
}
