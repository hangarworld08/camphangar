import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Campeonato FC26 · Hangar World",
  description: "Acompanhe ao vivo o Campeonato FC26 da Hangar World: grupos, jogos ao vivo e mata-mata.",
  icons: { icon: "/brand/logo-gold.png" },
};

export const viewport: Viewport = {
  themeColor: "#08080b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-bg text-text">{children}</body>
    </html>
  );
}
