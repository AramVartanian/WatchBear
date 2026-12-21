-- WatchBear demo baseline. Idempotent: safe to run on every backend start.
-- 1) smooths the month-end pile-up of "Unusual Transaction Patterns" alerts
-- 2) sets a fixed set of alerts to escalated / resolved / false positive
-- 3) adds analyst comments (inserted once, matched on alert + author + text)

-- Serialise concurrent workers; released at commit.
SELECT pg_advisory_xact_lock(727001);

-- 1) Spread rule 5 windows that close in the last 7 days of a month across that month.
--    Target day depends only on window_start and alert_id, so re-running is a no-op.
WITH target AS (
  SELECT
    p.pattern_alert_id,
    p.window_start,
    (p.window_start::date
      + 2
      + (abs(hashtext(p.alert_id::text)) % (
          EXTRACT(DAY FROM (date_trunc('month', p.window_start) + interval '1 month - 1 day'))::int - 2
        ))
    ) AS new_end
  FROM pattern_alerts p
  JOIN alerts a ON a.alert_id = p.alert_id
  WHERE a.rule_id = 5
    AND p.window_start IS NOT NULL
    AND date_trunc('month', p.window_end) = date_trunc('month', p.window_start)
    AND p.window_end::date >= (date_trunc('month', p.window_end) + interval '1 month - 7 days')::date
)
UPDATE pattern_alerts p
SET window_end = t.new_end + (p.window_end::time)
FROM target t
WHERE p.pattern_alert_id = t.pattern_alert_id
  AND p.window_end::date <> t.new_end;

-- 2) Baseline statuses. 2 = escalated, 3 = false positive, 4 = resolved.
DROP TABLE IF EXISTS demo_status;
CREATE TEMP TABLE demo_status (alert_id int PRIMARY KEY, status_id int NOT NULL);
INSERT INTO demo_status (alert_id, status_id) VALUES
  (1, 2), (3, 2),
  (36346, 2), (36385, 2),
  (16050, 2), (16349, 2),
  (24973, 2), (25013, 2),
  (29372, 2), (29671, 2),
  (41, 4), (16088, 4), (25012, 4),
  (36386, 3), (29410, 3), (300, 3);

UPDATE alerts a SET status_id = 1
WHERE a.status_id <> 1 AND NOT EXISTS (SELECT 1 FROM demo_status d WHERE d.alert_id = a.alert_id);

UPDATE alerts a SET status_id = d.status_id
FROM demo_status d
WHERE a.alert_id = d.alert_id AND a.status_id <> d.status_id;

-- 3) Comments.
DROP TABLE IF EXISTS demo_comments;
CREATE TEMP TABLE demo_comments (alert_id int, author text, content text, ts timestamp);
INSERT INTO demo_comments (alert_id, author, content, ts) VALUES
  (1, 'Lena Hofmann', 'Counterparty registered two weeks before the first transfer. Asked the relationship manager for the underlying contract.', '2025-11-18 09:42'),
  (1, 'Marc Dubois', 'Contract received. Invoice amounts match, but the goods description is generic. Keeping this escalated until Compliance reviews the supplier.', '2025-11-21 14:05'),
  (3, 'Lena Hofmann', 'Single credit of CHF 280,703 from a Danish company with no prior history on the account. Source of funds not yet documented.', '2025-11-19 11:20'),
  (36346, 'Sofia Brunner', 'Payment to a North Korean address is a hard stop under our sanctions policy. Escalating to the MLRO today.', '2025-11-17 08:55'),
  (36346, 'Marc Dubois', 'Client says this is a family remittance. No supporting documents provided. Account blocked pending MLRO decision.', '2025-11-20 16:30'),
  (36385, 'Sofia Brunner', 'Payment of CHF 3,140 to Iran with no stated purpose. The same client has a second Iran-linked payment in October, reviewing both together.', '2025-11-18 13:10'),
  (16050, 'Daniel Keller', 'Eleven transfers just under CHF 3,000 in nine days, all to different accounts at one bank. Looks structured.', '2025-11-19 10:05'),
  (16050, 'Lena Hofmann', 'Client profile shows a monthly turnover of CHF 8,000, this is more than three times that. Requesting a statement of wealth.', '2025-11-24 15:48'),
  (16349, 'Daniel Keller', 'Cash deposits split over four branches on consecutive days. Branch staff confirm the same person made all deposits.', '2025-11-20 09:15'),
  (24973, 'Sofia Brunner', 'Funds in and out within 48 hours, difference of 0.2 percent. Client has no trading business on file.', '2025-11-17 12:40'),
  (24973, 'Marc Dubois', 'Outgoing beneficiary is a newly opened account in Cyprus. Treating as pass-through until the client explains the flow.', '2025-11-22 10:25'),
  (24973, 'Lena Hofmann', 'Client called back, claims a loan repayment. No loan agreement on file. Remains escalated.', '2025-11-26 17:02'),
  (25013, 'Daniel Keller', 'CHF 155,304 in and CHF 158,779 out within one week through the same intermediary bank. Needs enhanced due diligence.', '2025-11-21 11:35'),
  (29372, 'Sofia Brunner', 'Activity is more than twenty times the client average for the quarter. Linked to the large Danish credit on alert 3.', '2025-11-19 15:20'),
  (29372, 'Marc Dubois', 'Merged review with alert 3. Requested bank statements for the last twelve months.', '2025-11-25 09:50'),
  (29671, 'Lena Hofmann', 'Spike of CHF 688,812 against a normal month of about CHF 45,000. Client is a new customer from Ukraine, onboarding file looks thin.', '2025-11-20 14:45'),
  (41, 'Daniel Keller', 'Sale of a property, notarised deed and bank confirmation received. Amount is consistent with the stated source of wealth.', '2025-11-17 10:10'),
  (16088, 'Marc Dubois', 'Salary and bonus payments split by the employer across several accounts. Confirmed with the HR letter on file. Closed.', '2025-11-18 16:00'),
  (25012, 'Sofia Brunner', 'Funds were passed on to the client''s own account at another bank. Documented and closed.', '2025-11-19 09:30'),
  (36386, 'Lena Hofmann', 'Payment goes to a university in Iran for a student already known to us. Documents on file. False positive.', '2025-11-18 11:55'),
  (29410, 'Daniel Keller', 'Annual insurance premium paid in one go, which explains the jump. No further concerns.', '2025-11-20 12:15'),
  (300, 'Marc Dubois', 'Regular quarterly payment to a known supplier, amount in line with the last four quarters. False positive.', '2025-11-21 08:45');

INSERT INTO comments (alert_id, author, content, timestamp)
SELECT d.alert_id, d.author, d.content, d.ts
FROM demo_comments d
WHERE EXISTS (SELECT 1 FROM alerts a WHERE a.alert_id = d.alert_id)
  AND NOT EXISTS (
    SELECT 1 FROM comments c
    WHERE c.alert_id = d.alert_id AND c.author = d.author AND c.content = d.content
  );

DROP TABLE IF EXISTS demo_status;
DROP TABLE IF EXISTS demo_comments;
