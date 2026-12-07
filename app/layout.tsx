import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Noto_Sans_Armenian } from "next/font/google";
import { LocaleProvider } from "../src/i18n/LocaleProvider";
import { getLocale } from "../src/i18n/getLocale";
import "../src/styles/globals.scss";

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-ibm-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const notoSansArmenian = Noto_Sans_Armenian({
  variable: "--font-noto-sans-armenian",
  subsets: ["armenian", "latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Church Program Team",
  description: "Private planning and announcements for the Church Program Team.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    title: "Church Program Team",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#f5f4ef",
};

export const instant = false;

export default async function RootLayout({
  children,
}: LayoutProps<"/">) {
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      className={`${ibmPlexSans.variable} ${notoSansArmenian.variable}`}
    >
      <body>
        <LocaleProvider initialLocale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
