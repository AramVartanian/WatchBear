"use client";

import { format, parseISO } from "date-fns";
import CountryFlag from "@/components/CountryFlag";

export type Transaction = {
  transaction_id?: number;
  id?: number;
  date: string;
  amount_chf?: number;
  amount?: number;
  original_currency?: string;
  currency?: string;
  type: string;
  direction?: "incoming" | "outgoing" | "in" | "out";
  counterparty: { bank?: string | null; entity?: string | null };
  country?: string;
  is_triggering_transaction?: boolean;
};

type TransactionModalProps = {
  title: string;
  transactions: Transaction[];
  isOpen: boolean;
  onClose: () => void;
};

export default function TransactionModal({
  title,
  transactions,
  isOpen,
  onClose,
}: TransactionModalProps) {
  if (!isOpen) return null;

  // Tidy the "Other (in/out)"-style titles into clean headers.
  const normalizeTitle = (t: string): string => {
    const m = t.match(/Transactions for Other\s*\(?(incoming|outgoing)\)?\s*(?:transactions)?/i);
    if (m) {
      const dir = m[1].toLowerCase() === "incoming" ? "Incoming" : "Outgoing";
      return `Other ${dir} Transactions`;
    }
    return t;
  };
  const displayTitle = normalizeTitle(title);

  const formatDate = (dateString: string) => {
    try {
      const date = parseISO(dateString);
      return format(date, "MMM dd, yyyy");
    } catch {
      return dateString;
    }
  };

  const getAmount = (tx: Transaction) => {
    return tx.amount_chf ?? tx.amount ?? 0;
  };

  const getDirection = (tx: Transaction) => {
    if (tx.direction === "incoming" || tx.direction === "in") return "incoming";
    if (tx.direction === "outgoing" || tx.direction === "out") return "outgoing";
    return null;
  };

  const totalAmount = transactions.reduce((sum, tx) => sum + getAmount(tx), 0);

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-[#0A0C1F] border border-[#635BFF]/25 rounded-2xl shadow-[0_20px_70px_rgba(0,0,0,0.6)] max-w-4xl w-full mx-4 max-h-[80vh] flex flex-col overflow-hidden pointer-events-auto animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-line flex justify-between items-center bg-white/[0.02] rounded-t-2xl">
          <h3 className="text-xl font-bold text-fg">{displayTitle}</h3>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-muted hover:text-[#C7D2FE] transition-colors rounded-full w-8 h-8 flex items-center justify-center hover:bg-[#635BFF]/15"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-6 wb-scroll">
          {transactions.length === 0 ? (
            <p className="text-muted">No transactions found.</p>
          ) : (
            <div className="space-y-4">
              {transactions.map((tx, idx) => {
                const txId = tx.transaction_id ?? tx.id ?? idx;
                const direction = getDirection(tx);
                const amount = getAmount(tx);
                const currency = tx.original_currency ?? tx.currency ?? "CHF";

                return (
                  <div
                    key={txId}
                    className="border border-line rounded-lg p-4 hover:bg-[#635BFF]/15 hover:border-[#635BFF]/50 transition-colors shadow-sm"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="font-semibold text-fg">
                          Transaction #{txId}
                          {tx.is_triggering_transaction && (
                            <span className="ml-2 px-2 py-1 bg-[#635BFF]/20 text-[#C7D2FE] text-xs rounded-full font-medium">
                              Triggering
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-muted mt-1">
                          {formatDate(tx.date)}
                        </div>
                      </div>
                      <div className="text-right">
                        {direction && (
                          <div
                            className="font-bold text-lg"
                            style={{
                              color:
                                direction === "incoming"
                                  ? "#34D399"
                                  : "#FB7185",
                            }}
                          >
                            {direction === "incoming"
                              ? "+"
                              : "-"}
                            {amount.toLocaleString("en-CH", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}{" "}
                            CHF
                          </div>
                        )}
                        {!direction && (
                          <div className="font-bold text-lg text-fg">
                            {amount.toLocaleString("en-CH", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}{" "}
                            CHF
                          </div>
                        )}
                        {currency !== "CHF" && (
                          <div className="text-xs text-muted mt-1">
                            {currency}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4 mt-3 text-sm">
                      <div>
                        <span className="text-muted">Type:</span>{" "}
                        <span className="font-medium">{tx.type}</span>
                      </div>
                      {tx.counterparty?.entity && (
                        <div className="col-span-2">
                          <span className="text-muted">Counterparty:</span>{" "}
                          <span className="font-medium">
                            {tx.counterparty.entity}
                          </span>
                          {tx.counterparty.bank && (
                            <span className="text-muted ml-2">
                              ({tx.counterparty.bank})
                            </span>
                          )}
                        </div>
                      )}
                      {tx.country && (
                        <div className="flex items-center gap-2">
                          <span className="text-muted">Country:</span>{" "}
                          <CountryFlag
                            countryCode={tx.country}
                            showName={true}
                            showCode={false}
                            size="sm"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {transactions.length > 0 && (
          <div className="p-4 border-t border-line bg-white/[0.02] rounded-b-2xl">
            <div className="flex justify-between text-sm">
              <span className="text-muted font-medium">
                Total Transactions: {transactions.length}
              </span>
              <span className="font-bold text-[#C7D2FE]">
                Total Amount:{" "}
                {totalAmount.toLocaleString("en-CH", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{" "}
                CHF
              </span>
            </div>
          </div>
        )}
      </div>
      <style jsx>{`
        @keyframes scale-in {
          from {
            transform: scale(0.94) translateY(8px);
            opacity: 0;
          }
          to {
            transform: scale(1) translateY(0);
            opacity: 1;
          }
        }
        .animate-scale-in {
          animation: scale-in 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }
      `}</style>
    </div>
  );
}

