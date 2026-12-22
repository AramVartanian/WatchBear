import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Space_Grotesk, Space_Mono } from "next/font/google";
import "./globals.css";
import LayoutClient from "./LayoutClient";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-grotesk",
  subsets: ["latin"],
  display: "swap",
});

const spaceMono = Space_Mono({
  variable: "--font-spacemono",
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "WatchBear: anti-money-laundering alerts, visualized",
    template: "%s | WatchBear",
  },
  description: SITE_DESCRIPTION,
  applicationName: "WatchBear",
  authors: [{ name: "Aram Vartanian", url: "https://www.linkedin.com/in/aramvartanian1" }],
  creator: "Aram Vartanian",
  openGraph: {
    type: "website",
    url: "/",
    siteName: "WatchBear",
    title: "WatchBear: visualizing the invisible",
    description: SITE_DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "WatchBear: visualizing the invisible",
    description: SITE_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#0C0E21",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} ${spaceMono.variable} antialiased`}
        style={{ background: "#05060F" }}
      >
        <LayoutClient>{children}</LayoutClient>
      </body>
    </html>
  );
}
