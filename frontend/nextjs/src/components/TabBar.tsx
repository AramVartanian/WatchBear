"use client";

// Icon components
const ClientIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
  </svg>
);

const AlertIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
  </svg>
);

interface Tab {
  id: 'client' | 'alert';
  label: string;
  iconType: 'client' | 'alert';
  disabled?: boolean;
}

interface TabBarProps {
  tabs: Tab[];
  activeTab: 'client' | 'alert';
  onTabChange: (tabId: 'client' | 'alert') => void;
  clientId: string;
  alertId?: string | null;
}

export default function TabBar({ tabs, activeTab, onTabChange, clientId, alertId }: TabBarProps) {
  const getIcon = (iconType: 'client' | 'alert') => {
    switch (iconType) {
      case 'client':
        return <ClientIcon />;
      case 'alert':
        return <AlertIcon />;
    }
  };

  return (
    <div className="bg-white/[0.04] border-b-2 border-line px-4 pt-2 flex gap-1">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        const isDisabled = tab.disabled;

        // Generate dynamic tab content
        let tabContent = tab.label;
        if (tab.id === 'client' && clientId) {
          tabContent = `Client ${clientId}`;
        } else if (tab.id === 'alert' && alertId) {
          tabContent = `Alert ${alertId}`;
        }

        return (
          <button
            key={tab.id}
            onClick={() => !isDisabled && onTabChange(tab.id)}
            disabled={isDisabled}
            className={`
              relative px-6 py-3 min-w-[200px] rounded-t-lg font-medium text-sm
              transition-all duration-200 border-t-2 border-x-2
              ${isActive
                ? 'bg-[#07091A] border-line border-b-0 text-fg shadow-md -mb-[2px]'
                : 'bg-white/[0.02] border-line border-b-2 text-muted hover:bg-white/[0.08] hover:text-[#C7D2FE] hover:border-[#635BFF]/40'
              }
              ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
            `}
          >
            <div className="flex items-center gap-2 justify-center">
              {getIcon(tab.iconType)}
              <span className="truncate">{tabContent}</span>
            </div>

            {/* Active indicator bar */}
            {isActive && (
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-600 to-blue-600" />
            )}
          </button>
        );
      })}
    </div>
  );
}
