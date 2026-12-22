import type { Metadata } from "next";

import { LandingPage } from "@/components/landing/LandingPage";
import { StructuredData } from "@/components/landing/StructuredData";

export const metadata: Metadata = {
  title: { absolute: "WatchBear: anti-money-laundering alerts, visualized" },
  alternates: { canonical: "/" },
};

// Root route is the project landing page (LayoutClient renders "/" without the
// app sidebar). The app itself starts at /dashboard.
export default function Home() {
  return (
    <>
      <StructuredData />
      <LandingPage />
    </>
  );
}
