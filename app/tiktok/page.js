import CreatorsPage, { creatorsMetadata } from "@/components/CreatorsPage";

export const revalidate = 300;
export const metadata = creatorsMetadata("TikTok", "/tiktok", "sus videos y perfiles");

export default function TikTokPage() {
  return <CreatorsPage platform="tiktok" />;
}
