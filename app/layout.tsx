import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { APP_CONFIG } from "@/lib/config";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { WelcomeBanner } from "@/components/WelcomeBanner";
import { ErrorSupportBanner } from "@/components/ErrorSupportBanner";

const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID || "zmy17z1y0x";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://audiotwin-spotify.vercel.app"
  ),
  title: `${APP_CONFIG.name} | Find Your Wrapped Audio Twin`,
  description:
    "Spotify Wrapped gave you an anonymous Audio Twin with no way to reach them. Match your twin card details and connect safely.",
  openGraph: {
    title: `${APP_CONFIG.name} | Find Your Wrapped Audio Twin`,
    description:
      "Spotify Wrapped gave you an anonymous Audio Twin with no way to reach them. Match your card and connect safely.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_CONFIG.name} | Find Your Wrapped Audio Twin`,
    description:
      "Spotify Wrapped gave you an anonymous Audio Twin with no way to reach them. Match your card and connect safely.",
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
        <ErrorSupportBanner />
        <main className="relative flex-1">{children}</main>
        <Footer />
        <WelcomeBanner />
        {CLARITY_ID && (
          <Script id="ms-clarity" strategy="afterInteractive">
            {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "${CLARITY_ID}");`}
          </Script>
        )}
      </body>
    </html>
  );
}
