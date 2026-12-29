import CreatorsPage, { creatorsMetadata } from "@/components/CreatorsPage";

export const revalidate = 300;
export const metadata = creatorsMetadata("Instagram", "/instagram", "sus fotos y perfiles");

export default function InstagramPage() {
  return <CreatorsPage platform="instagram" />;
}
