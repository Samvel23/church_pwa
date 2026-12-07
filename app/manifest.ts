import type { MetadataRoute } from "next";
import { getLocale } from "../src/i18n/getLocale";
import { getT } from "../src/i18n/getT";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = getT(await getLocale());

  return {
    name: t("app.title"),
    short_name: t("app.shortName"),
    description: t("app.description"),
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5f4ef",
    theme_color: "#f5f4ef",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
