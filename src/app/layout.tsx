import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/constants";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Signage World | Custom Premium Signage & Fabrication Solutions",
    template: "%s | Signage World Hisar",
  },
  description:
    "High-quality custom signage solutions including ACP sign boards, LED displays, acrylic letters, metal boards, and commercial branding fabrication. Serving retail, office, and business projects in Hisar, Haryana.",
  keywords:
    "premium signage, ACP sign board, LED sign board, Acrylic letters, Metal lettering, shopfront branding, signage fabrication, Signage World Hisar, signage near me",
  alternates: {
    canonical: "./",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: "Signage World",
    title: "Signage World | Custom Premium Signage & Fabrication Solutions",
    description:
      "High-quality custom signage solutions including ACP sign boards, LED displays, acrylic letters, metal boards, and commercial branding fabrication. Serving retail, office, and business projects in Hisar, Haryana.",
    images: [
      {
        url: "/LOGO/PNG.png",
        width: 1200,
        height: 630,
        alt: "Signage World Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Signage World | Custom Premium Signage & Fabrication Solutions",
    description:
      "High-quality custom signage solutions including ACP sign boards, LED displays, acrylic letters, metal boards, and commercial branding fabrication. Serving retail, office, and business projects in Hisar, Haryana.",
    images: ["/LOGO/PNG.png"],
  },
  verification: {
    google: "Tlu1rn47FIvhcQ3aZRFainn-NnaOgh38j3xNRNNW-y4",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} h-full scroll-smooth antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body
        className="min-h-full flex flex-col bg-white text-charcoal font-sans"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
