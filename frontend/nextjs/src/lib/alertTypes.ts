/** One alert row as returned by `GET /api/alerts`. */
export interface AlertRow {
  alert_id: number;
  client_id: number;
  status: string;
  rule_name?: string | null;
  summary?: string | null;
  evidence_json?: { rationale?: string | null } | null;
  window_end?: string | null;
  date?: string | null;
  amount_chf?: number | null;
  total_amount_received?: number | null;
  total_amount_sent?: number | null;
}

/** Paged response of `GET /api/alerts`. */
export interface AlertsPage {
  alerts: AlertRow[];
  totalEntries: number;
}

/** The fields of a rule that the filter dropdowns read. */
export interface RuleOption {
  id: number;
  name: string;
}

/** One alert-type count as returned by `GET /api/categories`. */
export interface CategoryCount {
  rule_id: number;
  count: number;
  name: string;
}
