import CreatorsPage, { creatorsMetadata } from "@/components/CreatorsPage";

export const revalidate = 300;
export const metadata = creatorsMetadata("Fanvue", "/fanvue");

export default function FanvuePage() {
  return <CreatorsPage platform="fanvue" />;
}
