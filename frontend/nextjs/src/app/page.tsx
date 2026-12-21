import type { Metadata } from "next";

import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "WatchBear: visualizing the invisible",
  description:
    "Novel visualizations for anti-money laundering work. A student project from ETH Zürich, pitched to Julius Bär. Try it on an example dataset.",
};

// Root route is the project landing page (LayoutClient renders "/" without the
// app sidebar). The app itself starts at /dashboard.
export default function Home() {
  return <LandingPage />;
}
