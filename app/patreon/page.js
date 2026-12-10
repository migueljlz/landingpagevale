import CreatorsPage, { creatorsMetadata } from "@/components/CreatorsPage";

export const revalidate = 300;
export const metadata = creatorsMetadata("Patreon", "/patreon");

export default function PatreonPage() {
  return <CreatorsPage platform="patreon" />;
}
