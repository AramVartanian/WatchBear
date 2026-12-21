import { useState, useMemo, useCallback } from "react";
import { format, parseISO } from "date-fns";
import type { Transaction } from "../TransactionModal";
import {
  extractDateFromLabel,
  extractCounterpartyFromSankeyLink,
  filterTransactionsByDate,
} from "../utils/transactionHelpers";

type TransactionViewerState = {
  selectedDate: string | null;
  selectedTransactionId: number | null;
  showDateModal: boolean;
  selectedCounterparty: string | null;
  selectedCountry: string | null;
  showCounterpartyModal: boolean;
};

type UseTransactionViewerReturn = {
  state: TransactionViewerState;
  handleBarClick: (label: string, value: number) => void;
  handleSankeyLinkClick: (
    sourceName: string,
    targetName: string,
    sourceCategory: string,
    targetCategory: string,
    value: number,
    skipSummaryLinks?: boolean
  ) => void;
  dateTransactions: Transaction[];
  counterpartyTransactions: Transaction[];
  closeDateModal: () => void;
  closeCounterpartyModal: () => void;
  getDateModalTitle: () => string;
  getCounterpartyModalTitle: () => string;
};

type TransactionSource = {
  date?: string;
  transaction_date?: string;
  transaction_id?: number;
  id?: number;
  amount_chf?: number;
  amount?: number;
  original_currency?: string;
  currency?: string;
  type?: string;
  transaction_type?: string;
  direction?: "incoming" | "outgoing" | "in" | "out";
  is_received?: boolean;
  counterparty_entity?: string;
  counterparty?: { entity?: string | null; bank?: string | null };
  counterparty_bank?: string;
  counterparty_country?: string;
  country?: string;
};

type TransactionMapper<T extends TransactionSource> = {
  getTransactions: () => T[];
  mapToTransaction: (tx: T) => Transaction;
  getDateField: (tx: T) => string;
  getCounterpartyField: (tx: T) => string | null;
  getCountryField: (tx: T) => string | null;
  getTransactionIdField: (tx: T) => number | null;
};

export function useTransactionViewer<T extends TransactionSource>(
  mapper: TransactionMapper<T>
): UseTransactionViewerReturn {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTransactionId, setSelectedTransactionId] = useState<
    number | null
  >(null);
  const [showDateModal, setShowDateModal] = useState(false);
  const [selectedCounterparty, setSelectedCounterparty] = useState<
    string | null
  >(null);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [showCounterpartyModal, setShowCounterpartyModal] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleBarClick = useCallback((label: string, _value: number) => {
    // Check if label contains transaction ID (format: "YYYY-MM-DD (ID: xxx)")
    const transactionIdMatch = label.match(/\(ID:\s*(\d+)\)/);
    if (transactionIdMatch) {
      // By transaction mode: filter by specific transaction ID
      const transactionId = parseInt(transactionIdMatch[1], 10);
      setSelectedTransactionId(transactionId);
      setSelectedDate(null); // Clear date selection
      setShowDateModal(true);
    } else {
      // By day mode: filter by date
      const dateOnly = extractDateFromLabel(label);
      setSelectedDate(dateOnly);
      setSelectedTransactionId(null); // Clear transaction ID selection
      setShowDateModal(true);
    }
  }, []);

  const handleSankeyLinkClick = useCallback(
    (
      sourceName: string,
      targetName: string,
      sourceCategory: string,
      targetCategory: string,
      value: number,
      skipSummaryLinks: boolean = false
    ) => {
      const counterpartyInfo = extractCounterpartyFromSankeyLink(
        sourceName,
        targetName,
        sourceCategory,
        targetCategory,
        skipSummaryLinks
      );

      // Allow empty string to match null/empty counterparty entities
      if (counterpartyInfo !== null) {
        setSelectedCounterparty(counterpartyInfo.entity);
        setSelectedCountry(counterpartyInfo.country);
        setShowCounterpartyModal(true);
      }
    },
    []
  );

  const dateTransactions = useMemo(() => {
    const transactions = mapper.getTransactions();

    // If transaction ID is selected, filter by that specific transaction
    if (selectedTransactionId !== null) {
      return transactions
        .filter((tx) => {
          const txId = mapper.getTransactionIdField(tx);
          return txId !== null && txId === selectedTransactionId;
        })
        .map(mapper.mapToTransaction);
    }

    // Otherwise, filter by date (by day mode)
    if (!selectedDate) return [];
    const filtered = filterTransactionsByDate(
      transactions.map((tx) => ({ date: mapper.getDateField(tx) })),
      selectedDate
    );
    // Map back to original transactions
    const filteredDates = new Set(filtered.map((f) => f.date));
    return transactions
      .filter((tx) => filteredDates.has(mapper.getDateField(tx)))
      .map(mapper.mapToTransaction);
  }, [selectedDate, selectedTransactionId, mapper]);

  const counterpartyTransactions = useMemo(() => {
    // Allow empty string to match null/empty counterparty entities
    if (selectedCounterparty === null) return [];
    const transactions = mapper.getTransactions();
    const selectedCounterpartyTrimmed = selectedCounterparty.trim();
    const selectedCountryTrimmed = selectedCountry?.trim() || null;

    return transactions
      .filter((tx) => {
        const counterparty = mapper.getCounterpartyField(tx);
        const counterpartyTrimmed = (counterparty || "").trim();

        // Match counterparty entity
        let entityMatches = false;
        if (selectedCounterpartyTrimmed === "") {
          entityMatches = counterpartyTrimmed === "" || counterparty === null;
        } else {
          entityMatches = counterpartyTrimmed === selectedCounterpartyTrimmed;
        }

        // Match country if specified
        if (!entityMatches) return false;
        if (selectedCountryTrimmed === null) return true; // No country filter

        const txCountry = mapper.getCountryField(tx);
        const txCountryTrimmed = (txCountry || "").trim();
        return txCountryTrimmed === selectedCountryTrimmed;
      })
      .map(mapper.mapToTransaction);
  }, [selectedCounterparty, selectedCountry, mapper]);

  const closeDateModal = useCallback(() => {
    setShowDateModal(false);
    setSelectedDate(null);
    setSelectedTransactionId(null);
  }, []);

  const closeCounterpartyModal = useCallback(() => {
    setShowCounterpartyModal(false);
    setSelectedCounterparty(null);
    setSelectedCountry(null);
  }, []);

  const getDateModalTitle = useCallback(() => {
    if (selectedTransactionId !== null) {
      return `Transaction #${selectedTransactionId}`;
    }
    return selectedDate
      ? `Transactions for ${format(parseISO(selectedDate), "MMM dd, yyyy")}`
      : "Transactions";
  }, [selectedDate, selectedTransactionId]);

  const getCounterpartyModalTitle = useCallback(() => {
    return selectedCounterparty
      ? `Transactions with ${selectedCounterparty}`
      : "Transactions";
  }, [selectedCounterparty]);

  return {
    state: {
      selectedDate,
      selectedTransactionId,
      showDateModal,
      selectedCounterparty,
      selectedCountry,
      showCounterpartyModal,
    },
    handleBarClick,
    handleSankeyLinkClick,
    dateTransactions,
    counterpartyTransactions,
    closeDateModal,
    closeCounterpartyModal,
    getDateModalTitle,
    getCounterpartyModalTitle,
  };
}
