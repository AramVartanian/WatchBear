"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Sidebar from "@/components/Sidebar";

// Routes that render full-bleed without the app shell (the landing page).
const CHROMELESS_ROUTES = ["/"];
import { NavigationProvider } from "@/contexts/NavigationContext";
import { AlertStatusProvider } from "@/contexts/AlertStatusContext";
import { RulesProvider } from "@/contexts/RulesContext";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000, // 5 min - data stays fresh, no refetch on back nav
        gcTime: 10 * 60 * 1000, // 10 min - keep cache when component unmounts
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;
function getQueryClient() {
  if (typeof window === "undefined") return makeQueryClient();
  if (!browserQueryClient) browserQueryClient = makeQueryClient();
  return browserQueryClient;
}

export default function LayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const pathname = usePathname();
  const chromeless = CHROMELESS_ROUTES.includes(pathname);

  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
    <NavigationProvider>
      <AlertStatusProvider>
        <RulesProvider>
          {chromeless ? (
            children
          ) : (
            <>
              <Sidebar
                collapsable={isSidebarCollapsed}
                onCollapse={setIsSidebarCollapsed}
              />

              <main
                className={`${
                  isSidebarCollapsed ? "ml-20" : "ml-64"
                } min-h-screen transition-all duration-300`}
              >
                {children}
              </main>
            </>
          )}
        </RulesProvider>
      </AlertStatusProvider>
    </NavigationProvider>
    </QueryClientProvider>
  );
}
