import type { Metadata, Viewport } from "next";
import "@fontsource-variable/sansita-swashed";
import "@fontsource-variable/atkinson-hyperlegible-next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vánoční kvíz",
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
