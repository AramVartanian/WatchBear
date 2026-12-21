/** A transaction in the shape the chart builders read. */
export type TxLike = {
  client_id: string;
  transaction_id: string;
  amount_chf: number;
  counterparty_entity: string;
  origin_country?: string;
  country?: string;
  date?: string;
  is_received?: boolean;
};
