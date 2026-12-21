"""WatchBear API: read-only endpoints behind the public demo.

The demo never changes shared data. Visitors' status changes and comments are
kept in their own browser, so the API only answers GET requests.
"""
import json
import logging
import os

import numpy as np
import pandas as pd
from typing import Optional
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from db_init import (
    check_database_initialized,
    initialize_database,
    load_from_db,
    apply_demo_seed,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("watchbear")

if not check_database_initialized():
    logger.info("Database is empty, running first-time initialization (takes 1 to 2 minutes)")
    initialize_database()
    logger.info("Database initialization complete")
else:
    logger.info("Database already initialized")

apply_demo_seed()

# API docs are off unless explicitly enabled, e.g. for local development.
DOCS_ENABLED = os.getenv("ENABLE_API_DOCS", "false").strip().lower() in ("1", "true", "yes", "on")
CORS_ORIGINS = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:3020").split(",") if origin.strip()]
READ_METHODS = {"GET", "HEAD", "OPTIONS"}
MAX_PAGE_SIZE = 200
GENERIC_ERROR = "Something went wrong while loading this data."

app = FastAPI(
    title="WatchBear API",
    version="1.0.0",
    docs_url="/docs" if DOCS_ENABLED else None,
    redoc_url=None,
    openapi_url="/openapi.json" if DOCS_ENABLED else None,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.middleware("http")
async def read_only(request, call_next):
    """The public demo is read-only: refuse every method that could change data."""
    if request.method not in READ_METHODS:
        return JSONResponse(
            status_code=405,
            content={"success": False, "error": "The demo is read-only. Your changes are saved in this browser only."},
        )
    return await call_next(request)


@app.get("/health", tags=["Monitoring"])
async def health():
    return {"status": "ok"}

def convert_numpy(obj):
    if obj is None:
        return None
    if isinstance(obj, (np.float64, np.int_, np.integer, np.floating)):
        val = obj.item()
        if isinstance(val, float) and (np.isnan(val) or np.isinf(val)):
            return None
        return val
    if isinstance(obj, float):
        if np.isnan(obj) or np.isinf(obj):
            return None
        return obj
    if isinstance(obj, np.generic):
        return obj.item()       # convert numpy scalar → python scalar
    if hasattr(obj, "tolist"):
        return obj.tolist()     # convert numpy arrays → python lists
    return obj

#http://0.0.0.0:8000/alerts
@app.get('/alerts')
def getAllAlerts(
    date_start: Optional[str] = None,
    date_end: Optional[str] = None,
    page: int = Query(1, ge=1),
    number_of_entries: int = Query(50, ge=1, le=MAX_PAGE_SIZE),
    rule: Optional[str] = None,
    status: Optional[int] = None,
    sort_by: Optional[str] = None,
    client_id: Optional[int] = None,
    sort_direction: Optional[str] = None,
    search: Optional[str] = None,
    alert_ids: Optional[str] = None):
    try:
        base = "SELECT alerts.alert_id, alerts.client_id, alerts.summary, alerts.timestamp, rules.name as rule_name, transactions.*, pattern_alerts.total_amount_received, pattern_alerts.total_amount_sent, status.name as status FROM alerts " \
        "join rules on rules.rule_id = alerts.rule_id " \
        "join transactions on transactions.transaction_id = alerts.transaction_id "\
        "join status on status.status_id = alerts.status_id "\
        "left join pattern_alerts on alerts.alert_id = pattern_alerts.alert_id "
        where_clauses = []
        params = {}
        if date_start and date_start != "":
            where_clauses.append("COALESCE(pattern_alerts.window_end, transactions.date) >= %(date_start)s")
            params["date_start"] = date_start
        if date_end and date_end != "":
            where_clauses.append("COALESCE(pattern_alerts.window_end, transactions.date) <= %(date_end)s")
            params["date_end"] = date_end
        if rule and rule != "":
            where_clauses.append("alerts.rule_id = %(rule)s")
            params["rule"] = rule
        if client_id is not None and client_id != "":
            where_clauses.append("alerts.client_id = %(client_id)s")
            params["client_id"] = client_id
        if search and search != "":
            where_clauses.append("(CAST(alerts.client_id AS TEXT) ILIKE %(search)s OR alerts.summary ILIKE %(search)s)")
            params["search"] = f"%{search}%"
        if status is not None and status != "":
            where_clauses.append("alerts.status_id = %(status)s")
            params["status"] = status
        if alert_ids:
            wanted = [int(x) for x in alert_ids.split(",") if x.strip().isdigit()][:200]
            where_clauses.append("alerts.alert_id = ANY(%(alert_ids)s)")
            params["alert_ids"] = wanted
        where_sql = " WHERE " + " AND ".join(where_clauses) if where_clauses else ""
        direction = "DESC" if sort_direction == "desc" else "ASC"
        if sort_by == "timestamp":
            order_clause = f"ORDER BY COALESCE(pattern_alerts.window_end, transactions.date) {direction}"
        elif sort_by == "amount":
            order_clause = f"ORDER BY COALESCE(pattern_alerts.total_amount_received + pattern_alerts.total_amount_sent, transactions.amount_chf) {direction}"
        else:
            order_clause = "ORDER BY COALESCE(pattern_alerts.window_end, transactions.date) DESC"
        limit = number_of_entries
        offset = (page - 1) * number_of_entries
        query = base + where_sql + " " + order_clause + " LIMIT %(limit)s OFFSET %(offset)s"
        params["limit"] = limit
        params["offset"] = offset
        count_query = "SELECT COUNT(*) FROM alerts " \
            "join rules on rules.rule_id = alerts.rule_id " \
            "join transactions on transactions.transaction_id = alerts.transaction_id "\
            "join status on status.status_id = alerts.status_id "\
            "left join pattern_alerts on alerts.alert_id = pattern_alerts.alert_id " + where_sql
        count_params = {k: v for k, v in params.items() if k not in ("limit", "offset")}
        totalEntries = load_from_db(count_query, count_params if count_params else None).iloc[0,0]
        relevantAlertInfos = load_from_db(query, params)
        #] todo: decide on relevant fields
        # --- Ensure JSON-safe output (replace NaN → None) ---
        safe_df = relevantAlertInfos.replace(
            [np.nan, np.inf, -np.inf],
            None)
        # Apply convert_numpy to each column
        for col in safe_df.columns:
            safe_df[col] = safe_df[col].apply(convert_numpy)

        # Convert to dict
        alerts_data = safe_df.to_dict(orient="records")

        # Additional safety: clean each alert record
        def clean_value(v):
            if isinstance(v, float):
                if np.isnan(v) or np.isinf(v):
                    return None
            return v

        cleaned_alerts = []
        for alert in alerts_data:
            cleaned_alert = {k: clean_value(v) for k, v in alert.items()}
            cleaned_alerts.append(cleaned_alert)

        return {
            "alerts": cleaned_alerts,
            "totalEntries": int(totalEntries)
        }
    except Exception:
        logger.exception("Failed to load alerts")
        return {"alerts": [], "totalEntries": 0, "error": GENERIC_ERROR}
@app.get('/categories')
def getAllCategories(
    date_start: Optional[str] = None,
    date_end: Optional[str] = None):
    """Get alert counts by category, optionally filtered by date range."""

    where_clauses = []
    params = {}
    joins = ""
    if date_start or date_end:
        joins = """
            LEFT JOIN pattern_alerts ON alerts.alert_id = pattern_alerts.alert_id
            LEFT JOIN transactions ON alerts.transaction_id = transactions.transaction_id
        """
        if date_start and date_start != "":
            where_clauses.append("COALESCE(pattern_alerts.window_end, transactions.date) >= %(date_start)s")
            params["date_start"] = date_start
        if date_end and date_end != "":
            where_clauses.append("COALESCE(pattern_alerts.window_end, transactions.date) <= %(date_end)s")
            params["date_end"] = date_end
    where_clause = " WHERE " + " AND ".join(where_clauses) if where_clauses else ""
    query = """
        SELECT alerts.rule_id, rules.name, count(*) as count
        FROM alerts
        JOIN rules ON rules.rule_id = alerts.rule_id
        """ + joins + where_clause + """
        GROUP BY alerts.rule_id, rules.name
    """
    return load_from_db(query, params if params else None).to_dict(orient="records")

@app.get('/rules')
def getRules():
    """Get rules configuration from JSON file or return defaults."""
    try:
        # Try to load from saved config file
        with open("rules_config.json", "r") as f:
            return json.load(f)
    except FileNotFoundError:
        # Return default rules if file doesn't exist
        default_rules = {
            "rules": [
                {
                    "id": 1,
                    "name": "Large Value Transactions",
                    "description": "Transaction absolute amount above a pre-defined threshold (e.g. CHF 10k)",
                    "parameters": [{"label": "Transaction absolute amount >=", "value": 100000, "type": "number"}],
                },
                {
                    "id": 2,
                    "name": "High Risk Jurisdictions",
                    "description": "Transaction to/from high-risk countries",
                    "parameters": [
                        {"label": "Transaction absolute amount >=", "value": 10000, "type": "number"},
                        {"label": "High-risk countries", "value": ["IR", "KP", "MM", "AF", "SY", "YE", "RU", "BY", "VE", "IQ", "LY", "SO", "SS", "HT"], "type": "countries"},
                    ],
                },
                {
                    "id": 3,
                    "name": "Smurfing",
                    "description": "Multiple transactions for the same client below the reporting threshold e.g. CHF 10k within a short period e.g. 7 days",
                    "parameters": [
                        {"label": "Total Transaction amount >=", "value": 10000, "type": "number"},
                        {"label": "Number of transactions to same client >=", "value": 10, "type": "number"},
                        {"label": "Within X day", "value": 7, "type": "number"},
                    ],
                },
                {
                    "id": 4,
                    "name": "Pass-Through",
                    "description": "Incoming turnover volume similar to outgoing volume for the same client within a short period",
                    "parameters": [
                        {"label": "Credit / Debit turnover >=", "value": 50000, "type": "number"},
                        {"label": "Discrepancy of Credit/Debit in % <=", "value": 10, "type": "number"},
                        {"label": "Within X day <=", "value": 7, "type": "number"},
                    ],
                },
                {
                    "id": 5,
                    "name": "Unusual Transaction Patterns",
                    "description": "Transactions that deviate from a customer's normal pattern of activity",
                    "parameters": [
                        {"label": "Credit & Debit turnover >=", "value": 100000, "type": "number"},
                        {"label": "Compute average of last X months", "value": 6, "type": "number"},
                        {"label": "Higher relative turnover to average in %", "value": 50, "type": "number"},
                    ],
                },
            ]
        }
        return default_rules

@app.get('/timeline')
def getTimeline(
    rule: Optional[str] = None,
    status: Optional[int] = None,
    date_start: Optional[str] = None,
    date_end: Optional[str] = None):
    """Get alert counts grouped by day for timeline chart."""

    where_clauses = []
    params = {}
    if rule and rule != "":
        where_clauses.append("alerts.rule_id = %(rule)s")
        params["rule"] = rule
    if status is not None and status != "":
        where_clauses.append("alerts.status_id = %(status)s")
        params["status"] = status
    if date_start and date_start != "":
        where_clauses.append("COALESCE(pattern_alerts.window_end, transactions.date) >= %(date_start)s")
        params["date_start"] = date_start
    if date_end and date_end != "":
        where_clauses.append("COALESCE(pattern_alerts.window_end, transactions.date) <= %(date_end)s")
        params["date_end"] = date_end
    where_clause = " WHERE " + " AND ".join(where_clauses) if where_clauses else ""
    query = """
        SELECT
            DATE_TRUNC('day', COALESCE(pattern_alerts.window_end, transactions.date)) as day,
            COUNT(*) as count
        FROM alerts
        LEFT JOIN pattern_alerts ON alerts.alert_id = pattern_alerts.alert_id
        LEFT JOIN transactions ON alerts.transaction_id = transactions.transaction_id
        """ + where_clause + """
        GROUP BY day
        ORDER BY day ASC
    """
    result = load_from_db(query, params if params else None)

    # Format data for frontend
    if result.empty:
        return {"dates": [], "counts": []}

    # Smart date formatting based on the number of days
    num_days = len(result)
    dates = []
    raw_dates = []

    for idx, date in enumerate(result['day']):
        parsed_date = pd.to_datetime(date)

        # Store the raw date in ISO format for tooltips
        raw_dates.append(parsed_date.strftime('%Y-%m-%d'))

        # Smart formatting based on data range
        # For longer ranges, show month labels at regular intervals
        if num_days <= 7:
            # Show day of week + date for week view
            formatted = parsed_date.strftime('%a %d/%m')
        elif num_days <= 31:
            # Show date only for month view
            formatted = parsed_date.strftime('%d/%m')
        elif num_days <= 90:
            # Show month names at month boundaries for 1-3 month ranges
            if parsed_date.day == 1 or idx == 0:
                # First day of month - show full month name
                formatted = parsed_date.strftime('%b')
            else:
                formatted = ""
        elif num_days <= 180:
            # Show month name at month boundaries for half-year view
            if parsed_date.day == 1 or idx == 0:
                formatted = parsed_date.strftime('%b')
            else:
                formatted = ""
        else:
            # Show month and year for yearly+ view at month boundaries
            if parsed_date.day == 1 or idx == 0:
                formatted = parsed_date.strftime('%b %y')
            elif idx == num_days - 1:
                # Also show last date
                formatted = parsed_date.strftime('%b %y')
            else:
                formatted = ""

        dates.append(formatted if formatted else "")

    counts = result['count'].tolist()

    return {
        "dates": dates,
        "raw_dates": raw_dates,
        "counts": counts
    }

@app.get('/clients/{client_id}')
def getClientProfile(client_id: int):
    """Get client profile by client ID."""
    try:
        client = load_from_db("SELECT * FROM clients WHERE client_id = %(cid)s", {"cid": client_id})
        if len(client) == 0:
            return {"error": f"Client {client_id} not found"}

        alerts = load_from_db("SELECT * FROM alerts LEFT JOIN pattern_alerts ON alerts.alert_id = pattern_alerts.alert_id AND alerts.client_id = pattern_alerts.client_id WHERE alerts.client_id = %(cid)s", {"cid": client_id})
        transactions = load_from_db("SELECT * FROM transactions WHERE client_id = %(cid)s ORDER BY date DESC", {"cid": client_id})

        # Convert to dict and handle NaN values
        client_dict = client.iloc[0].to_dict()

        # Replace NaN with None for JSON serialization
        counterparties = load_from_db("SELECT counterparty FROM client_counterparties WHERE client_id = %(cid)s", {"cid": client_id})
        client_dict = {k: (None if pd.isna(v) else v) for k, v in client_dict.items()}
        client_dict["declared_counterparties"] = counterparties['counterparty'].tolist()

        # Apply convert_numpy column by column - handle each field safely
        def clean_value(v):
            if isinstance(v, float):
                if np.isnan(v) or np.isinf(v):
                    return None
            return v

        try:
            alerts_safe = alerts.replace([np.nan, np.inf, -np.inf], None)
            for col in alerts_safe.columns:
                alerts_safe[col] = alerts_safe[col].apply(convert_numpy)
            alerts_data = alerts_safe.to_dict(orient="records")
            # Clean each alert record
            client_dict["alerts"] = [{k: clean_value(v) for k, v in alert.items()} for alert in alerts_data]
        except Exception as e:
            logger.warning("Could not process alerts for client %s: %s", client_id, e)
            client_dict["alerts"] = []

        try:
            transactions_safe = transactions.replace([np.nan, np.inf, -np.inf], None)
            for col in transactions_safe.columns:
                transactions_safe[col] = transactions_safe[col].apply(convert_numpy)
            transactions_data = transactions_safe.to_dict(orient="records")
            # Clean each transaction record
            client_dict["transactions"] = [{k: clean_value(v) for k, v in txn.items()} for txn in transactions_data]
        except Exception as e:
            logger.warning("Could not process transactions for client %s: %s", client_id, e)
            client_dict["transactions"] = []

        return client_dict
    except Exception:
        logger.exception("Failed to load client %s", client_id)
        return {"error": GENERIC_ERROR}

@app.get('/alerts/{alert_id}/comments')
def getCommentsForAlert(alert_id: int):
    """Get all comments for a specific alert, ordered newest first."""
    try:
        comments = load_from_db("""
            SELECT comment_id, alert_id, author, content, timestamp
            FROM comments
            WHERE alert_id = %(aid)s
            ORDER BY timestamp DESC
        """, {"aid": alert_id})

        if comments.empty:
            return {"comments": []}

        # Handle NaN/inf values
        safe_df = comments.replace([np.nan, np.inf, -np.inf], None)
        for col in safe_df.columns:
            safe_df[col] = safe_df[col].apply(convert_numpy)

        return {"comments": safe_df.to_dict(orient="records")}
    except Exception:
        logger.exception("Failed to load comments for alert %s", alert_id)
        return {"error": GENERIC_ERROR, "comments": []}

@app.get('/alerts/{alertId}/visualization')
def getAlertVisualizationData(alertId: int):
    """
    Get alert data formatted for graph component visualization.
    Returns data in format: [alert, ...transactions] for pattern alerts,
    or {alert, transaction} for single-transaction alerts.
    """
    try:
        # Get the alert (parameterized - SQL injection safe)
        alert_query = """
            SELECT a.*, r.rule_id, r.name as rule_name, s.name as status
            FROM alerts a
            JOIN rules r ON a.rule_id = r.rule_id
            JOIN status s ON a.status_id = s.status_id
            WHERE a.alert_id = %(aid)s
        """
        alert_df = load_from_db(alert_query, {"aid": int(alertId)})

        if len(alert_df) == 0:
            return {"error": f"Alert {alertId} not found"}

        alert = alert_df.iloc[0].to_dict()
        rule_id = alert['rule_id']

        # Clean alert data
        alert_clean = {k: (None if pd.isna(v) else convert_numpy(v)) for k, v in alert.items()}

        # Check if this is a pattern alert or single transaction alert
        pattern_check = load_from_db(
            "SELECT pattern_alert_id FROM pattern_alerts WHERE alert_id = %(aid)s",
            {"aid": int(alertId)}
        )

        if len(pattern_check) > 0:
            # Pattern alert - return [alert, ...transactions]
            pattern_alert_id = int(pattern_check.iloc[0]['pattern_alert_id'])

            # Get all transactions for this pattern
            transactions_query = """
                SELECT t.*
                FROM transactions t
                JOIN pattern_alert_transactions pat ON t.transaction_id = pat.transaction_id
                WHERE pat.pattern_alert_id = %(pid)s
                ORDER BY t.date ASC
            """
            transactions_df = load_from_db(transactions_query, {"pid": pattern_alert_id})

            # Format alert object (first element)
            timestamp_value = alert_clean['timestamp']
            if pd.notna(timestamp_value):
                if isinstance(timestamp_value, pd.Timestamp):
                    timestamp_str = timestamp_value.isoformat()
                else:
                    timestamp_str = str(timestamp_value)
            else:
                timestamp_str = None

            alert_obj = {
                "alert_id": int(alert_clean['alert_id']),
                "rule_id": int(alert_clean['rule_id']),
                "client_id": int(alert_clean['client_id']),
                "transaction_id": int(alert_clean['transaction_id']),
                "summary": alert_clean['summary'],
                "status_id": int(alert_clean['status_id']),
                "status": alert_clean.get('status', 'new'),
                "timestamp": timestamp_str
            }

            # Format transactions
            transactions_list = []
            for _, row in transactions_df.iterrows():
                txn_clean = {k: (None if pd.isna(v) else convert_numpy(v)) for k, v in row.to_dict().items()}

                # Format date properly (convert timestamp to date string if needed)
                date_value = txn_clean['date']
                if pd.notna(date_value):
                    if isinstance(date_value, pd.Timestamp):
                        date_str = date_value.strftime('%Y-%m-%d')
                    else:
                        date_str = str(date_value).split(' ')[0]  # Take date part only
                else:
                    date_str = ""

                # Format transaction object based on rule type
                txn_obj = {
                    "transaction_id": int(txn_clean['transaction_id']),
                    "date": date_str,
                    "client_id": int(txn_clean['client_id']),
                    "amount_chf": float(txn_clean['amount_chf']) if txn_clean['amount_chf'] else 0.0,
                    "original_currency": txn_clean['original_currency'] or "",
                    "type": txn_clean['type'] or "",
                    "counterparty_bank": txn_clean['counterparty_bank'],
                    "counterparty_entity": txn_clean['counterparty_entity'],
                    "is_received": bool(txn_clean['is_received']),
                    "country": txn_clean['country'] or ""
                }

                # Add id field for Pass-Through (rule_id == 4)
                if rule_id == 4:
                    txn_obj["id"] = txn_obj["transaction_id"]

                transactions_list.append(txn_obj)

            # Return as object with separate alert and transactions arrays
            return {"alert": alert_obj, "transactions": transactions_list}

        else:
            # Single transaction alert - return {alert, transaction} for Large Value or High Risk
            transaction_query = """
                SELECT t.*
                FROM transactions t
                WHERE t.transaction_id = %(tid)s
            """
            transaction_df = load_from_db(transaction_query, {"tid": int(alert_clean['transaction_id'])})

            if len(transaction_df) == 0:
                return {"error": f"Transaction {alert_clean['transaction_id']} not found"}

            txn_row = transaction_df.iloc[0]
            txn_clean = {k: (None if pd.isna(v) else convert_numpy(v)) for k, v in txn_row.to_dict().items()}

            # Format date properly
            date_value = txn_clean['date']
            if pd.notna(date_value):
                if isinstance(date_value, pd.Timestamp):
                    date_str = date_value.strftime('%Y-%m-%d')
                else:
                    date_str = str(date_value).split(' ')[0]  # Take date part only
            else:
                date_str = ""

            # Format alert object
            timestamp_value = alert_clean['timestamp']
            if pd.notna(timestamp_value):
                if isinstance(timestamp_value, pd.Timestamp):
                    timestamp_str = timestamp_value.isoformat()
                else:
                    timestamp_str = str(timestamp_value)
            else:
                timestamp_str = None

            alert_obj = {
                "alert_id": int(alert_clean['alert_id']),
                "rule_id": int(alert_clean['rule_id']),
                "client_id": int(alert_clean['client_id']),
                "transaction_id": int(alert_clean['transaction_id']),
                "summary": alert_clean['summary'],
                "status_id": int(alert_clean['status_id']),
                "status": alert_clean.get('status', 'new'),
                "timestamp": timestamp_str
            }

            # Add client_domicile for High Risk Jurisdictions (rule_id == 2)
            if rule_id == 2:
                client_df = load_from_db(
                    "SELECT domicile FROM clients WHERE client_id = %(cid)s",
                    {"cid": int(alert_clean['client_id'])}
                )
                client_domicile = client_df.iloc[0]['domicile'] if len(client_df) > 0 else ""
                alert_obj["client_domicile"] = client_domicile

            # Format transaction object
            transaction_obj = [{
                "transaction_id": int(txn_clean['transaction_id']),
                "date": date_str,
                "amount_chf": float(txn_clean['amount_chf']) if txn_clean['amount_chf'] else 0.0,
                "original_currency": txn_clean['original_currency'] or "",
                "type": txn_clean['type'] or "",
                "counterparty_bank": txn_clean['counterparty_bank'] or "",
                "counterparty_entity": txn_clean['counterparty_entity'] or "",
                "is_received": bool(txn_clean['is_received']),
                "country": txn_clean['country'] or ""
            }]

            return {"alert": alert_obj, "transactions": transaction_obj}

    except Exception:
        logger.exception("Failed to load visualization data for alert %s", alertId)
        return {"error": GENERIC_ERROR}
