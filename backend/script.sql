-- CLEAN DB UP if in invalid state --
DROP TABLE IF EXISTS rules, rule_parameters, clients, client_counterparties, 
transactions, alerts, status, pattern_alerts, pattern_alert_transactions, comments;


-- RULES AND PARAMETERS -------------------------------------------------------

create table Rules (
  rule_id     serial PRIMARY KEY,                -- unique id for each rule
  name        VARCHAR(100) UNIQUE,             -- human readable rule name
  description TEXT,                            -- explanation shown in UI / docs
  enabled     BOOLEAN DEFAULT true,            -- toggle rule on/off
  rule_type   VARCHAR(20)                      -- 'transaction' or 'pattern'
);

create table Rule_Parameters (
  rule_id     integer REFERENCES Rules(rule_id),  -- which rule this param belongs to
  key         VARCHAR(100),                    -- parameter name (e.g. 'multiplier')
  value       VARCHAR(255),                    -- parameter value (stored as string)
  created_at  TIMESTAMP DEFAULT NOW(),         -- when param was first set
  updated_at  TIMESTAMP DEFAULT NOW(),         -- last change (for audits)
  PRIMARY KEY (rule_id, key)                   -- one value per (rule, key) pair
);

-- CLIENTS ---------------------------------------------------------------------

create table Clients (
  client_id                 serial PRIMARY KEY,  -- bank-internal client id
  risk_rating               VARCHAR(10),       -- low/med/high or numeric risk
  opened_date               date,          -- when relationship started
  status                    VARCHAR(20),       -- active, closed, etc
  aum                       DECIMAL(15,2),     -- assets under management
  domicile                  VARCHAR(2),        -- ISO country code of residence
  nationality               VARCHAR(2),        -- ISO country code of
  country_of_business       VARCHAR(2),        -- ISO country code of business
  expected_monthly_turnover DECIMAL(15,2)      -- baseline for behaviour rules
);
-- CLIENT COUNTERPARTIES -------------------------------------------------------
create table Client_Counterparties (
  client_id    integer REFERENCES Clients(client_id),-- whose counterparties
  counterparty VARCHAR(255),                      -- name/id of known partner
  country      VARCHAR(110),                      -- country of this counterparty
  PRIMARY KEY (client_id, counterparty)           -- avoid duplicates per client
);

-- STATUS ----------------------------------------------------------------------

create table Status (
  status_id integer PRIMARY KEY,             -- id used in Alerts table
  name      VARCHAR(50) UNIQUE            -- e.g. 'new', 'in_review', 'closed'
);

-- TRANSACTIONS ----------------------------------------------------------------

create table Transactions (
  transaction_id serial PRIMARY KEY,        -- unique transaction id
  date           TIMESTAMP,              -- booking / value date
  client_id      integer REFERENCES Clients(client_id), -- owner of the account
  amount_chf     DECIMAL(15,2),          -- normalized amount in CHF
  original_currency VARCHAR(50),         -- original currency before FX
  type           VARCHAR(50),            -- e.g. 'wire', 'cash', 'securities'
  counterparty_bank VARCHAR(255),        -- counterparty bank
  counterparty_entity VARCHAR(255),      -- counterparty entity
  is_received    BOOLEAN DEFAULT true,   -- true = credit, false = debit
  country        VARCHAR(110)            -- country
);

-- ALERTS (SINGLE TRANSACTION) -------------------------------------------------
-- one alert row always refers to exactly one transaction

create table Alerts (
  alert_id        serial PRIMARY KEY,       -- case id shown in the UI
  rule_id         integer REFERENCES Rules(rule_id),       -- which rule fired
  client_id       integer REFERENCES Clients(client_id),   -- client under review
  transaction_id  integer REFERENCES Transactions(transaction_id), -- triggering tx
  summary         TEXT,                   -- human-readable explanation
  status_id       integer REFERENCES Status(status_id),    -- workflow status
  timestamp       TIMESTAMP DEFAULT NOW() -- when alert was created
);

-- PATTERN ALERTS (MULTI-TRANSACTION) -----------------------------------------
-- pattern alerts reuse Alerts as the “case”, but add aggregates + time window

create table Pattern_Alerts (
  pattern_alert_id     serial PRIMARY KEY,           -- id of the pattern record
  alert_id             integer REFERENCES Alerts(alert_id), -- parent alert/case
  client_id            integer REFERENCES Clients(client_id), -- owner of pattern
  total_amount_received DECIMAL(15,2),             -- sum of credits in pattern
  total_amount_sent     DECIMAL(15,2),             -- sum of debits in pattern
  window_start          TIMESTAMP,                 -- pattern start time
  window_end            TIMESTAMP,                 -- pattern end time
  created_at            TIMESTAMP DEFAULT NOW(),   -- record creation time
  updated_at            TIMESTAMP DEFAULT NOW()    -- last modification time
);

create table Pattern_Alert_Transactions (
  pattern_alert_id integer REFERENCES Pattern_Alerts(pattern_alert_id), -- pattern id
  transaction_id   integer REFERENCES Transactions(transaction_id),     -- member tx
  PRIMARY KEY (pattern_alert_id, transaction_id)                     -- no dup links
);

-- COMMENTS --------------------------------------------------------------------

create table Comments (
  comment_id serial PRIMARY KEY,        -- unique comment id
  alert_id   integer REFERENCES Alerts(alert_id), -- which alert this comment is for
  author     VARCHAR(100),            -- analyst name / user id (string for now)
  content    TEXT,                    -- comment text
  timestamp  TIMESTAMP DEFAULT NOW()  -- when comment was added 
);