"use client";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { DayPicker } from "react-day-picker";
import { format, differenceInDays, addMonths, subMonths, isBefore } from "date-fns";
import "react-day-picker/style.css";

type DateRangePickerProps = {
  startDate: string;
  endDate: string;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  onClear: () => void;
};

// ============================================================================
// DESIGN PARAMETERS
// ============================================================================
const DESIGN = {
  // Color palette, WatchBear navy
  colors: {
    primary: '#635BFF',           // WB indigo
    primaryLight: '#9E7AFF',      // WB violet
    primaryLighter: '#C7D2FE',    // WB ice
    primaryLightest: '#C7D2FE',   // WB ice
    background: 'rgba(99, 91, 255, 0.15)',
    backgroundHover: 'rgba(255, 255, 255, 0.06)',
    text: '#EDF0FF',              // WB fg
    textLight: '#C7D2FE',        // WB ice
    textLighter: '#8B93B7',      // muted blue-gray
    border: 'rgba(148, 140, 255, 0.16)',
    borderLight: 'rgba(148, 140, 255, 0.10)',
    white: '#EDF0FF',
  },

  // Range styling
  range: {
    // Endpoint circles
    endpointBorderColor: '#9E7AFF',      // WB violet
    endpointBorderWidth: '2px',
    endpointBgColor: '#635BFF',          // WB indigo
    endpointTextColor: '#ffffff',
    endpointShadow: '0 2px 10px rgba(99, 91, 255, 0.5)',

    // Middle days (continuous range)
    middleBgColor: '#635BFF',            // WB indigo
    middleOpacity: '0.2',
    middleTextColor: '#C7D2FE',          // WB ice text
    middleFontWeight: '600',

    // Border radius
    cornerRadius: '0.375rem',            // 6px rounded corners
  },

  // Spacing and layout
  spacing: {
    monthGap: '2.5rem',
    dayPadding: '0.5rem',
  },

  // Transitions
  transitions: {
    default: '0.15s ease-in-out',
    hover: '0.2s ease',
  },
};

// ============================================================================

export default function DateRangePicker({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onClear,
}: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const DROPDOWN_WIDTH = 700;
  const DROPDOWN_HEIGHT = 480;

  // Center dropdown in viewport so Apply/Clear are always accessible
  const updateDropdownPosition = () => {
    const left = Math.max(8, (window.innerWidth - DROPDOWN_WIDTH) / 2);
    const top = Math.max(8, (window.innerHeight - DROPDOWN_HEIGHT) / 2);
    setDropdownPosition({ top, left });
  };

  // Keep the open dropdown centred while the window resizes. The first
  // position is set when the dropdown opens (see toggleOpen).
  useEffect(() => {
    if (!isOpen) return;
    window.addEventListener("resize", updateDropdownPosition);
    return () => window.removeEventListener("resize", updateDropdownPosition);
  }, [isOpen]);

  // Close on scroll (dropdown is fixed, so scrolling would leave it floating)
  useEffect(() => {
    if (!isOpen) return;
    const handleScroll = () => {
      setIsClosing(true);
      setTimeout(() => {
        setIsOpen(false);
        setIsClosing(false);
      }, 150);
    };
    window.addEventListener("scroll", handleScroll, true);
    return () => window.removeEventListener("scroll", handleScroll, true);
  }, [isOpen]);

  // Left month and right month state
  const [leftMonth, setLeftMonth] = useState(new Date(2025, 7, 1)); // August 2025
  const [rightMonth, setRightMonth] = useState(new Date(2025, 8, 1)); // September 2025

  // Track the last two selected dates in order (local to dropdown - no parent update until Apply)
  const [selectionQueue, setSelectionQueue] = useState<Date[]>([]);
  // Pending selection - only applied to parent when user clicks Apply
  const [pendingStart, setPendingStart] = useState<string>("");
  const [pendingEnd, setPendingEnd] = useState<string>("");

  // Opening positions the dropdown and copies the applied range into the
  // pending selection, so edits stay local until Apply.
  const toggleOpen = () => {
    if (isOpen) {
      setIsOpen(false);
      return;
    }
    updateDropdownPosition();
    setPendingStart(startDate ?? "");
    setPendingEnd(endDate ?? "");
    setSelectionQueue(
      startDate && endDate
        ? [new Date(startDate), new Date(endDate)]
        : startDate
          ? [new Date(startDate)]
          : []
    );
    setIsOpen(true);
  };

  // Use pending values for display when dropdown is open
  const displayStart = isOpen ? pendingStart : startDate;
  const displayEnd = isOpen ? pendingEnd : endDate;

  // Get selection mode hint
  const getSelectionHint = () => {
    if (!displayStart && !displayEnd) return "Select start date";
    if (displayStart && !displayEnd) return "Select end date";
    if (displayStart && displayEnd) {
      const days = differenceInDays(new Date(displayEnd), new Date(displayStart));
      return `${days + 1} day${days !== 0 ? 's' : ''} selected`;
    }
    return "Select date range";
  };

  // Close dropdown when clicking outside with animation
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node) &&
          buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
        setIsClosing(true);
        setTimeout(() => {
          setIsOpen(false);
          setIsClosing(false);
        }, 200);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      setIsOpen(false);
      setIsClosing(false);
    }, 200);
  };

  const handleDayClick = (day: Date) => {
    // Add the clicked date to the selection queue (local only - no parent update until Apply)
    const newQueue = [...selectionQueue, day];
    if (newQueue.length > 2) newQueue.shift();

    setSelectionQueue(newQueue);

    if (newQueue.length === 1) {
      setPendingStart(format(newQueue[0], "yyyy-MM-dd"));
      setPendingEnd("");
    } else if (newQueue.length === 2) {
      const [date1, date2] = newQueue;
      if (isBefore(date1, date2)) {
        setPendingStart(format(date1, "yyyy-MM-dd"));
        setPendingEnd(format(date2, "yyyy-MM-dd"));
      } else {
        setPendingStart(format(date2, "yyyy-MM-dd"));
        setPendingEnd(format(date1, "yyyy-MM-dd"));
      }
    }
  };

  const handleApply = () => {
    onStartDateChange(pendingStart);
    onEndDateChange(pendingEnd);
    handleClose();
  };

  const formatDateDisplay = () => {
    const s = displayStart;
    const e = displayEnd;
    if (!s && !e) return "Select time frame";
    if (s && e) {
      const start = new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      const end = new Date(e).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      return `${start} → ${end}`;
    }
    if (s) {
      const start = new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      return `From ${start}`;
    }
    if (e) {
      const end = new Date(e).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      return `Until ${end}`;
    }
  };

  // Navigation handlers with constraints
  const handleLeftPrev = () => {
    setLeftMonth(subMonths(leftMonth, 1));
  };

  const handleLeftNext = () => {
    const nextMonth = addMonths(leftMonth, 1);
    // Can only go forward if it won't reach or pass the right month
    if (isBefore(nextMonth, rightMonth)) {
      setLeftMonth(nextMonth);
    }
  };

  const handleRightPrev = () => {
    const prevMonth = subMonths(rightMonth, 1);
    // Can only go back if it won't reach or pass the left month
    if (isBefore(leftMonth, prevMonth)) {
      setRightMonth(prevMonth);
    }
  };

  const handleRightNext = () => {
    setRightMonth(addMonths(rightMonth, 1));
  };

  // Check if navigation buttons should be disabled
  const canLeftGoNext = isBefore(addMonths(leftMonth, 1), rightMonth);
  const canRightGoPrev = isBefore(leftMonth, subMonths(rightMonth, 1));

  return (
    <div className="relative">
      <div className="flex flex-col">
        <label className="text-xs text-muted mb-1 font-medium">Time frame</label>
        <button
          type="button"
          ref={buttonRef}
          onClick={toggleOpen}
          className="w-[236px] h-10 px-3 border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-[#635BFF]/50 bg-[#07091A] hover:border-[#635BFF]/50 transition-colors text-left flex items-center justify-between text-sm font-medium text-fg overflow-hidden"
        >
          <span className={`truncate whitespace-nowrap ${displayStart || displayEnd ? "text-fg" : "text-muted"}`}>
            {formatDateDisplay()}
          </span>
          <svg
            className={`w-4 h-4 text-muted transition-transform ml-2 ${isOpen ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <>
          {/* Blurred dim backdrop, click to close (like the modals) */}
          <div
            onClick={handleClose}
            className={`fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-200 ${
              isClosing ? "opacity-0" : "opacity-100"
            }`}
            style={{ zIndex: 99998 }}
          />
          <div
            ref={dropdownRef}
            className={`fixed bg-[#0A0C1F] border border-[#635BFF]/25 rounded-2xl shadow-[0_20px_70px_rgba(0,0,0,0.6)] p-6 transition-all duration-200 ${
              isClosing ? "opacity-0 scale-95" : "opacity-100 scale-100"
            }`}
            style={{
              minWidth: `${DROPDOWN_WIDTH}px`,
              width: `${DROPDOWN_WIDTH}px`,
              top: dropdownPosition.top,
              left: dropdownPosition.left,
              zIndex: 99999,
              maxHeight: "calc(100vh - 48px)",
              overflowY: "auto",
            }}
          >
          {/* Close X, top-right */}
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close date picker"
            className="absolute top-4 right-4 z-10 text-[#C7D2FE] rounded-full w-8 h-8 flex items-center justify-center bg-white/[0.06] border border-line hover:bg-[#635BFF]/20 hover:text-white transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          {/* Selection hint banner */}
          <div className="mb-4 pb-4 border-b border-line">
            <div className="text-sm font-semibold" style={{ color: '#C7D2FE' }}>
              {getSelectionHint()}
            </div>
            {displayStart && displayEnd && (
              <div className="text-xs mt-1" style={{ color: '#AEB6D6' }}>
                {format(new Date(displayStart), 'MMM d, yyyy')} → {format(new Date(displayEnd), 'MMM d, yyyy')}
              </div>
            )}
          </div>

          <style jsx global>{`
            .rdp {
              --rdp-accent-color: ${DESIGN.colors.primaryLight};
              --rdp-background-color: ${DESIGN.colors.background};
              --rdp-accent-color-dark: ${DESIGN.colors.primary};
              --rdp-background-color-dark: ${DESIGN.colors.backgroundHover};
              --rdp-outline: none;
              --rdp-outline-selected: none;
              font-family: inherit;
            }

            /* Remove all default button styling */
            .rdp-day button,
            .rdp-button {
              border: none !important;
              outline: none !important;
            }

            .rdp-day button:focus,
            .rdp-day button:focus-visible,
            .rdp-button:focus,
            .rdp-button:focus-visible {
              outline: none !important;
              border: none !important;
              box-shadow: none !important;
            }

            .rdp-months {
              display: flex;
              gap: ${DESIGN.spacing.monthGap};
              position: relative;
            }

            .rdp-month {
              margin: 0;
              transition: transform 0.3s ease-out, opacity 0.3s ease-out;
            }

            .rdp-month:first-child {
              position: relative;
            }

            .rdp-month:first-child::after {
              content: '';
              position: absolute;
              right: -1.25rem;
              top: 0;
              bottom: 0;
              width: 1px;
              background: linear-gradient(to bottom, transparent, ${DESIGN.colors.border} 20%, ${DESIGN.colors.border} 80%, transparent);
            }

            .rdp-caption {
              display: flex;
              justify-content: center;
              align-items: center;
              padding: 0.75rem 0.5rem;
              margin-bottom: 0.75rem;
              border-bottom: 1px solid ${DESIGN.colors.borderLight};
              position: relative;
            }

            .rdp-caption_label {
              font-size: 0.9375rem;
              font-weight: 700;
              color: ${DESIGN.colors.text};
              letter-spacing: -0.01em;
            }

            /* Hide the built-in navigation completely */
            .rdp-nav {
              display: none !important;
            }

            .rdp-button_previous,
            .rdp-button_next {
              display: none !important;
            }

            .rdp-table {
              border-collapse: collapse;
            }

            /* Custom month-nav arrows, legible on navy */
            .left-month button svg,
            .right-month button svg {
              color: #C7D2FE;
            }

            .rdp-head_cell,
            .rdp-weekday {
              font-size: 0.6875rem;
              font-weight: 600;
              color: #AEB6D6 !important;
              text-align: center;
              padding: 0.625rem 0.25rem;
              text-transform: uppercase;
              letter-spacing: 0.025em;
            }

            .rdp-cell {
              padding: 0.125rem;
            }

            .rdp-day {
              width: 2.5rem;
              height: 2.5rem;
              font-size: 0.875rem;
              border-radius: ${DESIGN.range.cornerRadius};
              border: none !important;
              outline: none !important;
              cursor: pointer;
              transition: background-color ${DESIGN.transitions.default}, color ${DESIGN.transitions.default};
              position: relative;
              color: ${DESIGN.colors.text};
              overflow: hidden;
            }
            /* idle day numbers legible on navy; inner button fills the cell as a rounded square */
            .rdp-day button,
            .rdp-day_button,
            .rdp-day .rdp-button_reset {
              color: ${DESIGN.colors.text} !important;
              font-weight: 500;
              width: 100% !important;
              height: 100% !important;
              border-radius: ${DESIGN.range.cornerRadius} !important;
              background: transparent !important;
              transition: background-color ${DESIGN.transitions.default}, color ${DESIGN.transitions.default};
            }

            .rdp-day:focus,
            .rdp-day:focus-visible {
              outline: none !important;
              border: none !important;
            }

            /* Hover on UNPICKED cells = clean rounded SQUARE fill (no circle, no scale) */
            .rdp-day:hover:not(.rdp-day_disabled):not(.rdp-day_selected):not(.rdp-day_range_start):not(.rdp-day_range_end):not(.rdp-day_range_middle),
            .rdp-day:hover:not(.rdp-day_disabled):not(.rdp-day_selected):not(.rdp-day_range_start):not(.rdp-day_range_end):not(.rdp-day_range_middle) button {
              background-color: rgba(99, 91, 255, 0.22) !important;
              color: #ffffff !important;
              border-radius: ${DESIGN.range.cornerRadius} !important;
            }

            /* Hover on PICKED middle-range cells = brighten the ribbon a touch */
            .rdp-day_range_middle:hover:not(.rdp-day_disabled)::before {
              opacity: 0.34 !important;
            }
            .rdp-day_range_middle:hover:not(.rdp-day_disabled) {
              color: #ffffff !important;
            }
            /* Hover on PICKED endpoints = subtle lift so they respond too */
            .rdp-day_range_start:hover:not(.rdp-day_disabled),
            .rdp-day_range_end:hover:not(.rdp-day_disabled) {
              filter: brightness(1.12);
            }

            .rdp-day_selected {
              background-color: ${DESIGN.colors.primaryLight} !important;
              color: ${DESIGN.colors.white} !important;
              font-weight: 600;
              box-shadow: 0 2px 4px rgba(147, 51, 234, 0.2);
            }

            .rdp-day_today:not(.rdp-day_selected) {
              font-weight: 600;
              color: ${DESIGN.colors.primaryLight};
              box-shadow: inset 0 0 0 1px ${DESIGN.colors.primaryLight};
            }

            .rdp-day_disabled,
            .rdp-day_disabled button {
              color: #5a6280 !important;
              cursor: not-allowed;
              opacity: 0.5;
            }

            /* ============================================================
               RANGE STYLING - Refined visual hierarchy
               ============================================================ */

            /* Reset all range day styles first */
            .rdp-day_range_start,
            .rdp-day_range_end,
            .rdp-day_range_middle {
              background: transparent !important;
              border-radius: 0 !important;
              position: relative;
            }

            /* Middle days - soft transparent background ribbon */
            .rdp-day_range_middle {
              color: ${DESIGN.range.middleTextColor} !important;
              font-weight: ${DESIGN.range.middleFontWeight};
            }

            /* Add background shading via ::before pseudo-element for middle days */
            .rdp-day_range_middle::before {
              content: '';
              position: absolute;
              inset: 0;
              background-color: ${DESIGN.range.middleBgColor};
              opacity: ${DESIGN.range.middleOpacity};
              z-index: -1;
              pointer-events: none;
            }

            /* Endpoint circles - crisp and clean on neutral background */
            .rdp-day_range_start:not(.rdp-day_range_end),
            .rdp-day_range_end:not(.rdp-day_range_start) {
              background-color: ${DESIGN.range.endpointBgColor} !important;
              color: ${DESIGN.range.endpointTextColor} !important;
              font-weight: 700;
              box-shadow: ${DESIGN.range.endpointShadow};
              z-index: 10;
              position: relative;
              border: none !important;
              outline: none !important;
            }

            /* Start endpoint - left rounded corners only */
            .rdp-day_range_start:not(.rdp-day_range_end) {
              border-top-left-radius: ${DESIGN.range.cornerRadius} !important;
              border-bottom-left-radius: ${DESIGN.range.cornerRadius} !important;
            }

            /* End endpoint - right rounded corners only */
            .rdp-day_range_end:not(.rdp-day_range_start) {
              border-top-right-radius: ${DESIGN.range.cornerRadius} !important;
              border-bottom-right-radius: ${DESIGN.range.cornerRadius} !important;
            }

            /* Single day selection - fully rounded endpoint */
            .rdp-day_range_start.rdp-day_range_end {
              background-color: ${DESIGN.range.endpointBgColor} !important;
              color: ${DESIGN.range.endpointTextColor} !important;
              font-weight: 700;
              box-shadow: ${DESIGN.range.endpointShadow};
              z-index: 10;
              position: relative;
              border-radius: ${DESIGN.range.cornerRadius} !important;
              border: none !important;
              outline: none !important;
            }

            /* Custom navigation for left month */
            .left-month .rdp-nav {
              position: absolute;
              left: 0.5rem;
              top: 0.75rem;
            }

            /* Custom navigation for right month */
            .right-month .rdp-nav {
              position: absolute;
              right: 0.5rem;
              top: 0.75rem;
            }
          `}</style>

          {/* Custom two-month layout with navigation */}
          <div className="flex gap-10 mb-6">
            {/* Left month with custom navigation */}
            <div className="relative left-month">
              <div className="absolute right-0 top-0 z-20 flex gap-1">
                <button
                  type="button"
                  onClick={handleLeftPrev}
                  className="p-1.5 rounded-md hover:bg-white/[0.06] transition-all"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={handleLeftNext}
                  disabled={!canLeftGoNext}
                  className={`p-1.5 rounded-md transition-all ${
                    canLeftGoNext ? 'hover:bg-white/[0.06]' : 'opacity-25 cursor-not-allowed'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
              <DayPicker
                mode="single"
                selected={undefined}
                onDayClick={handleDayClick}
                month={leftMonth}
                onMonthChange={setLeftMonth}
                numberOfMonths={1}
                showOutsideDays={false}
                disableNavigation
                modifiers={{
                  range_start: displayStart ? [new Date(displayStart)] : [],
                  range_end: displayEnd ? [new Date(displayEnd)] : [],
                  range_middle: (() => {
                    if (!displayStart || !displayEnd) return [];
                    const start = new Date(displayStart);
                    const end = new Date(displayEnd);
                    const middle = [];
                    const current = new Date(start);
                    current.setDate(current.getDate() + 1);
                    while (current < end) {
                      middle.push(new Date(current));
                      current.setDate(current.getDate() + 1);
                    }
                    return middle;
                  })()
                }}
                modifiersClassNames={{
                  range_start: 'rdp-day_range_start',
                  range_end: 'rdp-day_range_end',
                  range_middle: 'rdp-day_range_middle'
                }}
              />
            </div>

            {/* Right month with custom navigation */}
            <div className="relative right-month">
              <div className="absolute right-0 top-0 z-20 flex gap-1">
                <button
                  type="button"
                  onClick={handleRightPrev}
                  disabled={!canRightGoPrev}
                  className={`p-1.5 rounded-md transition-all ${
                    canRightGoPrev ? 'hover:bg-white/[0.06]' : 'opacity-25 cursor-not-allowed'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={handleRightNext}
                  className="p-1.5 rounded-md hover:bg-white/[0.06] transition-all"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
              <DayPicker
                mode="single"
                selected={undefined}
                onDayClick={handleDayClick}
                month={rightMonth}
                onMonthChange={setRightMonth}
                numberOfMonths={1}
                showOutsideDays={false}
                disableNavigation
                modifiers={{
                  range_start: displayStart ? [new Date(displayStart)] : [],
                  range_end: displayEnd ? [new Date(displayEnd)] : [],
                  range_middle: (() => {
                    if (!displayStart || !displayEnd) return [];
                    const start = new Date(displayStart);
                    const end = new Date(displayEnd);
                    const middle = [];
                    const current = new Date(start);
                    current.setDate(current.getDate() + 1);
                    while (current < end) {
                      middle.push(new Date(current));
                      current.setDate(current.getDate() + 1);
                    }
                    return middle;
                  })()
                }}
                modifiersClassNames={{
                  range_start: 'rdp-day_range_start',
                  range_end: 'rdp-day_range_end',
                  range_middle: 'rdp-day_range_middle'
                }}
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="grid grid-cols-2 gap-8 pt-5 mt-4 border-t border-line">
            <button
              type="button"
              onClick={() => {
                setPendingStart("");
                setPendingEnd("");
                setSelectionQueue([]);
                onClear();
                handleClose();
              }}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-white/[0.08] border border-white/20 rounded-lg hover:bg-white/[0.14] hover:border-[#635BFF]/60 active:scale-95 transition-all duration-200"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-4 py-2.5 text-sm font-semibold text-white rounded-lg hover:brightness-115 hover:shadow-[0_4px_18px_rgba(99,91,255,0.45)] active:scale-95 transition-all duration-150"
              style={{ background: 'linear-gradient(90deg, #635BFF, #9E7AFF)' }}
            >
              Apply
            </button>
          </div>
        </div>
          </>,
        document.body
      )}
    </div>
  );
}
