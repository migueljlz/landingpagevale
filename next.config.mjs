/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["telegram"],
  // Fotos ligeras (components/Photo.js). Pocos tamaños y caché larga para no gastar el cupo gratis de Vercel;
  // cada foto subida tiene un nombre único, así que nunca queda una versión vieja.
  images: {
    formats: ["image/webp"],
    qualities: [75],
    imageSizes: [96, 480],
    deviceSizes: [640],
    minimumCacheTTL: 2678400, // 31 días
    localPatterns: [{ pathname: "/uploads/**", search: "" }],
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/friends/**", search: "" }],
  },
};
export default nextConfig;
