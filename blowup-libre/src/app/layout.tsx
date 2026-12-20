import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-archivo" });

export const metadata: Metadata = {
  title: "Blow Up Libre — coach de viralidad con IA",
  description: "Analiza videos, genera ideas y guiones para TikTok, Reels y Shorts gratis con Gemini.",
};

export const viewport: Viewport = { themeColor: "#F2F3F5" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${archivo.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
