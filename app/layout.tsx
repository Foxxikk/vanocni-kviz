import type { Metadata, Viewport } from "next";
import "@fontsource/titan-one/400.css";
import "@fontsource-variable/baloo-2";
import "./globals.css";
import "./tv.css";
import "./phone.css";
import "./host.css";

export const metadata: Metadata = {
  title: "Vánoční kvíz u Kolibů",
  description: "Rodinný pubquiz: naskenujte QR kód, založte tým a hrajte.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#072630" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs">
      <body>{children}</body>
    </html>
  );
}
