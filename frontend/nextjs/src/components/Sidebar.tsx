"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useNavigation } from "@/contexts/NavigationContext";
import Image from "next/image";
import { WB, WB_THEME } from "@/components/watchbear/palette";

const WB_GRADIENT = `linear-gradient(90deg, ${WB.indigo}, ${WB.violet})`;

interface SidebarProps {
  onCollapse?: (collapsed: boolean) => void;
  collapsable?: boolean;
}

// SVG Icons as React components
const HomeIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
  </svg>
);

const SettingsIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);

const SearchIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
);

export default function Sidebar({ collapsable ,onCollapse }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(collapsable ?? false);
  const pathname = usePathname();
  const router = useRouter();
  const { hasUnsavedChanges, setShowNavigationWarning, setPendingNavigation } = useNavigation();

  useEffect(() => {
    if (onCollapse) {
      onCollapse(isCollapsed);
    }
  }, [isCollapsed, onCollapse]);

  const navItems = [
    { name: "Overview", path: "/dashboard", icon: HomeIcon },
    { name: "Investigations", path: "/investigations", icon: SearchIcon },
    { name: "Rules", path: "/rules", icon: SettingsIcon },
  ];

  const handleNavigation = (e: React.MouseEvent, path: string) => {
    if (hasUnsavedChanges && pathname !== path) {
      e.preventDefault();
      setPendingNavigation(() => () => router.push(path));
      setShowNavigationWarning(true);
    }
  };

  return (
    <div
      style={{ ...WB_THEME, background: "#07091A" }}
      className={`dark ${
        isCollapsed ? "w-20" : "w-64"
      } text-fg border-r border-line h-screen fixed left-0 top-0 transition-all duration-300 flex flex-col`}
    >
      {/* Header */}
      <div className={`p-4 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} border-b border-line`}>
        {!isCollapsed ? (
          <>
            <Link
              href="/"
              title="Back to the WatchBear page"
              className="flex items-center gap-3 rounded-lg -m-1 p-1 transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]"
            >
              <div className="w-9 h-9 rounded-lg overflow-hidden flex-shrink-0">
                <Image
                  src="/images/logo.png"
                  alt="WatchBear Logo"
                  width={36}
                  height={36}
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="wordmark text-xl">
                WatchBear
              </span>
            </Link>
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="p-2 hover:bg-white/[0.06] rounded-lg transition-colors"
              title="Collapse sidebar"
            >
              <svg
                className="w-5 h-5 text-muted"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M11 19l-7-7 7-7m8 14l-7-7 7-7"
                />
              </svg>
            </button>
          </>
        ) : (
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hover:bg-white/[0.06] rounded-lg transition-colors w-9 h-9 overflow-hidden flex-shrink-0"
            title="Expand sidebar"
          >
            <Image
              src="/images/logo.png"
              alt="WatchBear Logo"
              width={36}
              height={36}
              className="w-full h-full object-cover"
            />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4">
        {navItems.map((item) => {
          const isActive = pathname === item.path;
          const IconComponent = item.icon;
          return (
            <Link
              key={item.path}
              href={item.path}
              onClick={(e) => handleNavigation(e, item.path)}
              title={isCollapsed ? item.name : undefined}
              className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'} px-4 py-3 rounded-lg mb-2 transition-all duration-200 ${
                isActive
                  ? "text-white shadow-md"
                  : "text-muted hover:bg-white/[0.06] hover:text-fg"
              }`}
              style={isActive ? { backgroundImage: WB_GRADIENT } : undefined}
            >
              <IconComponent className="w-5 h-5 flex-shrink-0" />
              {!isCollapsed && <span className="font-medium">{item.name}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Footer: demo identity and a way back to the project page */}
      {!isCollapsed && (
        <div className="p-4 border-t border-line space-y-2">
          <div
            className="flex items-center gap-3 p-3 rounded-xl border"
            style={{
              borderColor: `${WB.indigo}33`,
              background: `linear-gradient(90deg, ${WB.indigo}12, ${WB.violet}12)`,
            }}
          >
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-sm font-semibold text-white"
              style={{ backgroundImage: WB_GRADIENT }}
            >
              DA
            </div>
            <div className="min-w-0 leading-tight">
              <div className="text-sm font-semibold text-fg">Demo analyst</div>
              <div className="text-xs text-muted mt-0.5">Synthetic data only</div>
            </div>
          </div>
          <Link
            href="/"
            className="mt-1 flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#635BFF] px-4 text-sm font-medium text-white shadow-[0_6px_20px_-6px_rgb(99_91_255/0.7)] transition-[background-color,transform] duration-150 hover:bg-[#7A73FF] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C7D2FE] focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060F]"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to the main page
          </Link>
        </div>
      )}
    </div>
  );
}
