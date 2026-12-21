import type { Metadata } from "next";
import {
  Geist,
  Geist_Mono,
  Bodoni_Moda,
  Space_Grotesk,
  Space_Mono,
  Pinyon_Script,
} from "next/font/google";
import "./globals.css";
import LayoutClient from "./LayoutClient";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Design-kit fonts, exposed as the --font-* CSS vars that globals.css maps to
// Tailwind's font-display / font-sans / font-mono / font-script utilities.
const bodoni = Bodoni_Moda({
  variable: "--font-bodoni",
  subsets: ["latin"],
  display: "swap",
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

const pinyon = Pinyon_Script({
  variable: "--font-pinyon",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "WatchBear",
  description: "Novel visualizations for anti-money laundering work. A student project from ETH Zürich.",
  openGraph: {
    title: "WatchBear: visualizing the invisible",
    description: "Novel visualizations for anti-money laundering work. A student project from ETH Zürich, pitched to Julius Bär.",
    url: "https://watchbear.ch",
    siteName: "WatchBear",
    images: [
      {
        url: "https://watchbear.ch/images/logo.png",
        width: 660,
        height: 860,
        alt: "WatchBear",
      },
    ],
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${bodoni.variable} ${spaceGrotesk.variable} ${spaceMono.variable} ${pinyon.variable} antialiased`}
        style={{ background: "#05060F" }}
      >
        <LayoutClient>{children}</LayoutClient>
      </body>
    </html>
  );
}
