import type { Metadata, Viewport } from "next";
import "./globals.css";
import { APP_CONFIG } from "@/lib/config";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: `${APP_CONFIG.name} — Find Your Wrapped Audio Twin`,
  description:
    "Spotify Wrapped gave you an anonymous Audio Twin with no way to reach them. Match your twin card details and connect safely.",
  openGraph: {
    title: `${APP_CONFIG.name} — Find Your Wrapped Audio Twin`,
    description:
      "Spotify Wrapped gave you an anonymous Audio Twin with no way to reach them. Match your card and connect.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c0f0d",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Syne:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="flex min-h-[100dvh] flex-col bg-[var(--bg-base)] text-[var(--text-primary)] selection:bg-[#ddf279] selection:text-[#0c0f0d]">
        <div className="film-grain" aria-hidden="true" />
        <Navbar />
        <main className="relative flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
