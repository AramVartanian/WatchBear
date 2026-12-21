"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import CountryFlag from "@/components/CountryFlag";
import SegmentedControl, { type SegmentedOption } from "@/components/SegmentedControl";
import DateRangePicker from "@/components/DateRangePicker";

// Short throttle so the table updates live as the thumb moves (not only on release),
// while still coalescing rapid drag events for performance.
const AMOUNT_SLIDER_DEBOUNCE_MS = 40;

type DirectionFilter = "both" | "incoming" | "outgoing";

const DIRECTION_OPTIONS: ReadonlyArray<SegmentedOption<DirectionFilter>> = [
  { value: "both", label: "Both" },
  { value: "incoming", label: "Incoming", tone: "positive" },
  { value: "outgoing", label: "Outgoing", tone: "negative" },
];

/** The transaction fields the table reads. Rows may carry more. */
export interface TableTransaction {
  transaction_id?: string | number;
  date?: string | null;
  amount_chf?: number | null;
  is_received?: boolean | string | null;
  counterparty_entity?: string | null;
  counterparty_bank?: string | null;
  counterparty?: string | null;
  origin_country?: string | null;
  country?: string | null;
}

const DEFAULT_MAX_AMOUNT = 1000000;

function maxAbsAmount(transactions: readonly TableTransaction[]): number {
  if (transactions.length === 0) return DEFAULT_MAX_AMOUNT;
  return Math.ceil(Math.max(...transactions.map(tx => Math.abs(tx.amount_chf || 0))) / 1000) * 1000;
}

function isIncomingTx(tx: TableTransaction): boolean {
  return tx.is_received === true || tx.is_received === 'true' || tx.is_received === 'True';
}

interface TransactionsTableProps {
  transactions: readonly TableTransaction[];
  title?: string;
  showPagination?: boolean;
  initialPageSize?: number;
  /** When set, this transaction is highlighted and sorted to the top (for pattern alert "Involved Transactions") */
  triggeringTransactionId?: number | null;
  // Optional controlled filter state
  dateStart?: string;
  dateEnd?: string;
  amountRange?: [number, number];
  onDateStartChange?: (date: string) => void;
  onDateEndChange?: (date: string) => void;
  onAmountRangeChange?: (range: [number, number]) => void;
}

export default function TransactionsTable({
  transactions: initialTransactions,
  title = "Transaction History",
  showPagination = true,
  initialPageSize = 10,
  triggeringTransactionId,
  dateStart: externalDateStart,
  dateEnd: externalDateEnd,
  amountRange: externalAmountRange,
  onDateStartChange,
  onDateEndChange,
  onAmountRangeChange,
}: TransactionsTableProps) {
  // Calculate max amount for slider
  const maxAmount = useMemo(() => maxAbsAmount(initialTransactions), [initialTransactions]);

  // Use controlled state if provided, otherwise use internal state
  const [internalDateStart, setInternalDateStart] = useState<string>("");
  const [internalDateEnd, setInternalDateEnd] = useState<string>("");
  const [internalAmountRange, setInternalAmountRange] = useState<[number, number]>([0, maxAmount]);

  // Uncontrolled: reset the range when the max changes (a controlled parent resets its own).
  const [prevMaxAmount, setPrevMaxAmount] = useState(maxAmount);
  if (prevMaxAmount !== maxAmount) {
    setPrevMaxAmount(maxAmount);
    setInternalAmountRange([0, maxAmount]);
  }

  const dateStart = externalDateStart !== undefined ? externalDateStart : internalDateStart;
  const dateEnd = externalDateEnd !== undefined ? externalDateEnd : internalDateEnd;
  const amountRange = externalAmountRange !== undefined ? externalAmountRange : internalAmountRange;

  const setDateStart = (value: string) => {
    if (onDateStartChange) onDateStartChange(value);
    else setInternalDateStart(value);
  };

  const setDateEnd = (value: string) => {
    if (onDateEndChange) onDateEndChange(value);
    else setInternalDateEnd(value);
  };

  const setAmountRange = (value: [number, number]) => {
    if (onAmountRangeChange) onAmountRangeChange(value);
    else setInternalAmountRange(value);
  };

  // Local state for slider - updates immediately for smooth dragging; the applied amountRange follows after a short debounce
  const [sliderAmountRange, setSliderAmountRange] = useState<[number, number]>(amountRange);

  // Sync slider when amountRange changes from outside (e.g., Reset, maxAmount), adjusted during render
  const [prevAmountRange, setPrevAmountRange] = useState<[number, number]>(amountRange);
  if (prevAmountRange[0] !== amountRange[0] || prevAmountRange[1] !== amountRange[1]) {
    setPrevAmountRange(amountRange);
    setSliderAmountRange(amountRange);
  }

  // Debounce: the slider moves at once, the filter value is applied once dragging pauses
  const sliderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearSliderTimer = () => {
    if (sliderTimerRef.current !== null) {
      clearTimeout(sliderTimerRef.current);
      sliderTimerRef.current = null;
    }
  };
  useEffect(() => clearSliderTimer, []);

  const moveSlider = (next: [number, number]) => {
    setSliderAmountRange(next);
    clearSliderTimer();
    sliderTimerRef.current = setTimeout(() => {
      sliderTimerRef.current = null;
      if (next[0] !== amountRange[0] || next[1] !== amountRange[1]) {
        setAmountRange(next);
      }
    }, AMOUNT_SLIDER_DEBOUNCE_MS);
  };

  const [page, setPage] = useState(1);
  const [sortColumn, setSortColumn] = useState<'date' | 'amount' | null>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>('both');

  // Reset page when filters change (live slider value keeps pagination on page 1 while dragging), adjusted during render
  const pageResetKey = `${dateStart}|${dateEnd}|${sliderAmountRange[0]}|${sliderAmountRange[1]}`;
  const [prevPageResetKey, setPrevPageResetKey] = useState(pageResetKey);
  if (prevPageResetKey !== pageResetKey) {
    setPrevPageResetKey(pageResetKey);
    setPage(1);
  }

  // Filter and sort transactions
  const filteredAndSortedTransactions = useMemo(() => {
    let filtered = [...initialTransactions];

    // Date filtering
    if (dateStart) {
      filtered = filtered.filter(tx => {
        const txDate = new Date(tx.date ?? "");
        const startDate = new Date(dateStart);
        return txDate >= startDate;
      });
    }
    if (dateEnd) {
      filtered = filtered.filter(tx => {
        const txDate = new Date(tx.date ?? "");
        const endDate = new Date(dateEnd);
        return txDate <= endDate;
      });
    }

    // Amount filtering, use the LIVE slider value so results add/remove smoothly
    // while dragging (not only on release).
    filtered = filtered.filter(tx => {
      const absAmount = Math.abs(tx.amount_chf || 0);
      return absAmount >= sliderAmountRange[0] && absAmount <= sliderAmountRange[1];
    });

    // Direction filtering
    if (directionFilter !== 'both') {
      filtered = filtered.filter(tx => {
        const isIncoming = isIncomingTx(tx);
        if (directionFilter === 'incoming') return isIncoming;
        if (directionFilter === 'outgoing') return !isIncoming;
        return true;
      });
    }

    // Sorting: when triggeringTransactionId is set, triggering row always first
    const isTriggering = (tx: TableTransaction) =>
      triggeringTransactionId != null &&
      Number(tx.transaction_id) === Number(triggeringTransactionId);

    if (sortColumn) {
      filtered.sort((a, b) => {
        // Triggering first when applicable
        if (triggeringTransactionId != null) {
          const aTrig = isTriggering(a) ? 1 : 0;
          const bTrig = isTriggering(b) ? 1 : 0;
          if (bTrig !== aTrig) return bTrig - aTrig; // triggering (1) before non-triggering (0)
        }
        if (sortColumn === 'date') {
          const dateA = new Date(a.date ?? "").getTime();
          const dateB = new Date(b.date ?? "").getTime();
          return sortDirection === 'asc' ? dateA - dateB : dateB - dateA;
        } else if (sortColumn === 'amount') {
          const amountA = Math.abs(Number(a.amount_chf));
          const amountB = Math.abs(Number(b.amount_chf));
          return sortDirection === 'asc' ? amountA - amountB : amountB - amountA;
        }
        return 0;
      });
    } else if (triggeringTransactionId != null) {
      // No column sort but we want triggering first
      filtered.sort((a, b) => {
        const aTrig = isTriggering(a) ? 1 : 0;
        const bTrig = isTriggering(b) ? 1 : 0;
        return bTrig - aTrig;
      });
    }

    return filtered;
  }, [initialTransactions, dateStart, dateEnd, sliderAmountRange, sortColumn, sortDirection, directionFilter, triggeringTransactionId]);

  const totalPages = Math.ceil(filteredAndSortedTransactions.length / initialPageSize);
  const paginatedTransactions = showPagination
    ? filteredAndSortedTransactions.slice((page - 1) * initialPageSize, page * initialPageSize)
    : filteredAndSortedTransactions;

  const handleSort = (column: 'date' | 'amount') => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('desc');
    }
    setPage(1);
  };

  const generatePageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;

    if (totalPages === 0) return pages;
    if (totalPages <= maxVisible + 2) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (page <= 3) {
        for (let i = 1; i <= maxVisible; i++) {
          pages.push(i);
        }
        pages.push("end");
        pages.push(totalPages);
      } else if (page >= totalPages - 2) {
        pages.push(1);
        pages.push("start");
        for (let i = totalPages - maxVisible + 1; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        pages.push(1);
        pages.push("start");
        for (let i = page - 1; i <= page + 1; i++) {
          pages.push(i);
        }
        pages.push("end");
        pages.push(totalPages);
      }
    }
    return pages;
  };

  const formatAmount = (value: number) => {
    if (value >= 1000000) {
      return `${(value / 1000000).toFixed(1)}M`;
    } else if (value >= 1000) {
      return `${(value / 1000).toFixed(0)}K`;
    }
    return value.toString();
  };

  return (
    <div className="bg-[#07091A] rounded-lg shadow-sm overflow-hidden">
      {/* Header with filters */}
      <div className="p-6 border-b border-line">
        <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:justify-between">
          <h2 className="text-2xl font-bold text-fg">{title}</h2>

          {/* Filters: one row beside the title on wide screens, wrapping under the title below that */}
          <div className="flex flex-wrap items-end gap-3">
          {/* Amount Range Slider */}
          <div className="flex min-w-[180px] flex-1 basis-[220px] flex-col 2xl:w-[260px] 2xl:flex-none">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-muted font-medium">Amount (CHF)</label>
              <span className="text-xs text-[#C7D2FE] font-medium tabular-nums">
                {formatAmount(sliderAmountRange[0])} – {formatAmount(sliderAmountRange[1])}
              </span>
            </div>
            <div className="relative">
              {/* Bordered container, same height/border/radius as the other controls */}
              <div className="relative flex h-10 items-center rounded-lg border border-line bg-white/[0.02] px-3">
                <div className="relative h-full w-full flex items-center">
                {/* Track */}
                <div className="absolute left-0 right-0 h-2 bg-white/[0.06] rounded-full" />
                {/* Active track - uses sliderAmountRange for immediate visual feedback */}
                <div
                  className="absolute h-2 rounded-full"
                  style={{
                    background: "linear-gradient(90deg, #635BFF, #4CC9F0)",
                    left: `${(sliderAmountRange[0] / maxAmount) * 100}%`,
                    right: `${100 - (sliderAmountRange[1] / maxAmount) * 100}%`,
                  }}
                />
                {/* Min slider */}
                <input
                  type="range"
                  min="0"
                  max={maxAmount}
                  step={Math.max(1, Math.floor(maxAmount / 1000))}
                  value={sliderAmountRange[0]}
                  onChange={(e) => {
                    const newMin = Number(e.target.value);
                    if (newMin < sliderAmountRange[1]) {
                      moveSlider([newMin, sliderAmountRange[1]]);
                    }
                  }}
                  className="absolute w-full h-2 bg-transparent appearance-none pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#07091A] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#635BFF] [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:hover:scale-110 [&::-webkit-slider-thumb]:transition-transform [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[#07091A] [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#635BFF] [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:shadow-md [&::-moz-range-thumb]:hover:scale-110 [&::-moz-range-thumb]:transition-transform"
                />
                {/* Max slider */}
                <input
                  type="range"
                  min="0"
                  max={maxAmount}
                  step={Math.max(1, Math.floor(maxAmount / 1000))}
                  value={sliderAmountRange[1]}
                  onChange={(e) => {
                    const newMax = Number(e.target.value);
                    if (newMax > sliderAmountRange[0]) {
                      moveSlider([sliderAmountRange[0], newMax]);
                    }
                  }}
                  className="absolute w-full h-2 bg-transparent appearance-none pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#07091A] [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#4CC9F0] [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:hover:scale-110 [&::-webkit-slider-thumb]:transition-transform [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[#07091A] [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#4CC9F0] [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:shadow-md [&::-moz-range-thumb]:hover:scale-110 [&::-moz-range-thumb]:transition-transform"
                />
                </div>
              </div>
            </div>
          </div>

          {/* Direction Toggle */}
          <div className="flex flex-col">
            <label className="text-xs text-muted font-medium mb-1 block">Direction</label>
            <SegmentedControl
              ariaLabel="Direction"
              value={directionFilter}
              onChange={setDirectionFilter}
              options={DIRECTION_OPTIONS}
            />
          </div>

          {/* Date Range Picker */}
          <div className="flex flex-col">
            <DateRangePicker
              startDate={dateStart}
              endDate={dateEnd}
              onStartDateChange={setDateStart}
              onEndDateChange={setDateEnd}
              onClear={() => {
                setDateStart("");
                setDateEnd("");
              }}
            />
          </div>

          {/* Reset filters, h-10 matches Direction/DatePicker/TimeFrame height; spacer label aligns its button row */}
          <div className="flex flex-col">
            <label className="text-xs font-medium mb-1 block invisible select-none" aria-hidden>Reset</label>
            <button
              onClick={() => {
                setDateStart("");
                setDateEnd("");
                clearSliderTimer();
                setSliderAmountRange([0, maxAmount]);
                setAmountRange([0, maxAmount]);
                setDirectionFilter("both");
                setPage(1);
              }}
              className="h-10 px-4 text-xs font-medium text-muted bg-white/[0.04] border border-line rounded-lg hover:bg-white/[0.08] hover:text-[#C7D2FE] hover:border-[#635BFF]/40 transition-colors flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Reset
            </button>
          </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto wb-scroll">
        <table className="w-full">
          <thead className="bg-white/[0.02] border-b border-line">
            <tr>
              {triggeringTransactionId != null && (
                <th className="px-6 py-3 text-left text-xs font-medium text-muted  w-24">
                  Alert
                </th>
              )}
              <th
                className="px-6 py-3 text-left text-xs font-medium text-muted  cursor-pointer hover:bg-white/[0.06] transition-colors"
                onClick={() => handleSort('date')}
              >
                <div className="flex items-center gap-2">
                  Date
                  <svg
                    className={`w-4 h-4 transition-opacity ${
                      sortColumn === 'date' ? 'opacity-100' : 'opacity-30'
                    }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    {sortDirection === 'desc' && sortColumn === 'date' ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    )}
                  </svg>
                </div>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-muted ">
                Counterparty
              </th>
              <th
                className="px-6 py-3 text-left text-xs font-medium text-muted  cursor-pointer hover:bg-white/[0.06] transition-colors"
                onClick={() => handleSort('amount')}
              >
                <div className="flex items-center gap-2">
                  Amount (CHF)
                  <svg
                    className={`w-4 h-4 transition-opacity ${
                      sortColumn === 'amount' ? 'opacity-100' : 'opacity-30'
                    }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    {sortDirection === 'desc' && sortColumn === 'amount' ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    )}
                  </svg>
                </div>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-muted ">
                Origin Country
              </th>
            </tr>
          </thead>
          <tbody className="bg-[#07091A] divide-y divide-[color:var(--line)]">
            {paginatedTransactions.map((tx, index) => {
              const isTriggeringTx =
                triggeringTransactionId != null &&
                Number(tx.transaction_id) === Number(triggeringTransactionId);
              return (
              <tr
                key={tx.transaction_id || index}
                className={`transition-colors ${
                  isTriggeringTx ? 'bg-[#FB7185]/12 hover:bg-[#FB7185]/20' : 'hover:bg-white/[0.06]'
                }`}
              >
                {triggeringTransactionId != null && (
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    {isTriggeringTx ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-[#FB7185]/20 text-[#FB7185] border border-[#FB7185]/40">
                        Triggering
                      </span>
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </td>
                )}
                <td className="px-6 py-4 whitespace-nowrap text-sm text-fg">
                  {tx.date ? new Date(tx.date).toLocaleDateString('en-GB', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                  }) : '-'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-fg">
                  {tx.counterparty_entity || tx.counterparty_bank || tx.counterparty || '-'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-fg">
                  {(() => {
                    const isIncoming = isIncomingTx(tx);
                    const displayAmount = tx.amount_chf?.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '-';
                    return (
                      <span className={isIncoming ? 'text-[#34D399] font-semibold' : 'text-[#FB7185] font-semibold'}>
                        {isIncoming ? '+' : '-'}{displayAmount}
                      </span>
                    );
                  })()}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-muted">
                  {tx.origin_country || tx.country ? (
                    <CountryFlag
                      countryCode={tx.origin_country || tx.country}
                      showName={true}
                      showCode={false}
                      size="sm"
                    />
                  ) : (
                    <span className="text-muted">-</span>
                  )}
                </td>
              </tr>
            );
            })}
          </tbody>
        </table>
      </div>

      {/* Empty state */}
      {paginatedTransactions.length === 0 && (
        <div className="px-6 py-12 text-center text-muted">
          No transactions found
        </div>
      )}

      {/* Pagination, always rendered under the rows (like AML Alerts): count on the left,
          page nav on the right, even for a single page. Footer hugs the rows, no dead space. */}
      {showPagination && (
        <div className="px-6 py-4 border-t border-line flex items-center justify-between">
          <div className="text-sm text-muted">
            Showing {paginatedTransactions.length} of {filteredAndSortedTransactions.length} transactions
          </div>
          <div className="flex gap-1">
            <button
              className={`px-3 py-1 border rounded ${
                page === 1 ? "opacity-50 cursor-not-allowed" : "hover:bg-white/[0.06]"
              }`}
              onClick={() => page > 1 && setPage(page - 1)}
              disabled={page === 1}
            >
              &lt;
            </button>

            {generatePageNumbers().map((p, idx) =>
              p === "start" || p === "end" ? (
                <span key={`ellipsis-${idx}`} className="px-3 py-1">
                  ...
                </span>
              ) : (
                <button
                  key={p}
                  onClick={() => setPage(p as number)}
                  className={`px-3 py-1 border rounded ${
                    p === page ? "bg-purple-600 text-white" : "hover:bg-white/[0.06]"
                  }`}
                >
                  {p}
                </button>
              )
            )}

            <button
              className={`px-3 py-1 border rounded ${
                page === totalPages ? "opacity-50 cursor-not-allowed" : "hover:bg-white/[0.06]"
              }`}
              onClick={() => page < totalPages && setPage(page + 1)}
              disabled={page === totalPages}
            >
              &gt;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
