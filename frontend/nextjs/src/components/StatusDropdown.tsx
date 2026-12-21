"use client";

import { useState, useRef, useEffect } from "react";
import { useAlertStatus } from "@/contexts/AlertStatusContext";

interface StatusDropdownProps {
  alertId: number;
  currentStatus: string;
  onStatusChange?: (newStatus: string) => void;
}

const STATUS_OPTIONS = [
  { id: 1, name: "new", label: "New" },
  { id: 2, name: "escalated", label: "Escalated" },
  { id: 3, name: "false positive", label: "False Positive" },
  { id: 4, name: "resolved", label: "Resolved" },
];

const STATUS_COLORS: Record<string, string> = {
  new: "bg-white/[0.06] text-fg border border-white/[0.10]",
  escalated: "bg-amber-400/15 text-amber-300 border border-amber-400/30",
  "false positive": "bg-emerald-400/15 text-emerald-300 border border-emerald-400/30",
  resolved: "bg-sky-400/15 text-sky-300 border border-sky-400/30",
};

export default function StatusDropdown({
  alertId,
  currentStatus,
  onStatusChange,
}: StatusDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  const { getStatus, updateStatus } = useAlertStatus();
  
  // Use global state if available, otherwise fall back to prop
  const status = getStatus(alertId, currentStatus?.toLowerCase() || "new");

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleStatusChange = (newStatusName: string) => {
    const normalizedStatus = newStatusName.toLowerCase();
    setIsOpen(false);

    // Demo mode: the choice is saved in this browser only (see lib/demoStore).
    // The shared database is read-only, so nothing is sent to the server.
    updateStatus(alertId, normalizedStatus, currentStatus?.toLowerCase() || "new");
    onStatusChange?.(normalizedStatus);
  };

  const getStatusColor = (statusName: string) => {
    return STATUS_COLORS[statusName.toLowerCase()] || STATUS_COLORS.new;
  };

  const getDisplayLabel = (statusName: string) => {
    const option = STATUS_OPTIONS.find(
      (opt) => opt.name.toLowerCase() === statusName.toLowerCase()
    );
    if (option) return option.label;
    return statusName.charAt(0).toUpperCase() + statusName.slice(1);
  };

  return (
    <div
      ref={dropdownRef}
      className="relative inline-flex items-center"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`h-8 px-3 rounded-full text-xs font-medium leading-none ${getStatusColor(
          status
        )} cursor-pointer hover:brightness-125 active:scale-95 transition-all inline-flex items-center gap-1.5`}
      >
        {getDisplayLabel(status)}
        <svg
          className={`w-3 h-3 transition-transform ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1 w-36 bg-[#07091A] rounded-lg shadow-lg border border-line z-50 overflow-hidden">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.id}
              onClick={() => handleStatusChange(option.name)}
              className={`w-full px-3 py-2 text-left text-sm transition-colors flex items-center gap-2 ${
                status.toLowerCase() === option.name.toLowerCase()
                  ? "bg-[#635BFF]/15 text-[#C7D2FE]"
                  : "text-fg hover:bg-white/[0.06] hover:text-[#C7D2FE]"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  option.name === "escalated"
                    ? "bg-amber-400"
                    : option.name === "false positive"
                    ? "bg-emerald-400"
                    : option.name === "resolved"
                    ? "bg-sky-400"
                    : "bg-[#C7D2FE]"
                }`}
              />
              <span className="flex-1">{option.label}</span>
              {status.toLowerCase() === option.name.toLowerCase() && (
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
