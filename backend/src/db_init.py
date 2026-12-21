import gzip
import os
import psycopg2
from psycopg2 import sql
import logging

import pandas as pd


logger = logging.getLogger("watchbear.db")


def open_csv(path):
    """Open a data file as text, whether it is plain or gzip-compressed."""
    if path.endswith(".gz"):
        return gzip.open(path, "rt", encoding="utf8")
    return open(path, "r", encoding="utf8")


def get_db_connection():
    """Connect to Postgres using POSTGRES_URL, which Docker Compose builds from the env file."""
    postgres_url = os.getenv("POSTGRES_URL")
    if not postgres_url:
        raise RuntimeError("POSTGRES_URL is not set. Start the stack with Docker Compose, see the README.")
    return psycopg2.connect(postgres_url)


def check_database_initialized():
    """
    Check if database has been initialized by counting tables.
    Returns True if tables exist, False otherwise.
    """
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute("""
            SELECT COUNT(*)
            FROM information_schema.tables
            WHERE table_schema = 'public'
        """)

        table_count = cursor.fetchone()[0]
        cursor.close()
        conn.close()

        # We expect at least 9 tables: status, rules, clients, rule_parameters,
        # client_counterparties, transactions, alerts, pattern_alerts, pattern_alert_transactions
        if table_count >= 9:
            logger.info(f"Database already initialized ({table_count} tables found)")
            return True
        else:
            logger.info(f"Database not initialized (only {table_count} tables found)")
            return False

    except Exception as e:
        logger.info(f"Error checking database: {e}")
        return False


def initialize_database():
    """
    Create schema and load CSV data into the database.
    This runs only on first deployment when database is empty.
    """
    conn = None
    try:
        conn = get_db_connection()
        conn.autocommit = False
        cursor = conn.cursor()

        logger.info("=" * 80)
        logger.info("DATABASE INITIALIZATION")
        logger.info("=" * 80)

        # Step 1: Create schema from script.sql
        logger.info("\nStep 1: Creating database schema...")
        script_path = os.path.join(os.path.dirname(__file__), "script.sql")
        if not os.path.exists(script_path):
            # Try parent directory
            script_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "script.sql")

        with open(script_path, 'r', encoding="utf8") as f:
            schema_sql = f.read()

        cursor.execute(schema_sql)
        conn.commit()
        logger.info("Schema created successfully")

        # Step 2: Load CSV data using COPY command
        logger.info("\nStep 2: Loading CSV data into database...")

        csv_dir = os.path.join(os.path.dirname(__file__), "CSVs")
        if not os.path.exists(csv_dir):
            # Try parent directory
            csv_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "CSVs")

        # Tables in dependency order (foreign keys)
        tables = [
            "status",
            "rules",
            "clients",
            "rule_parameters",
            "client_counterparties",
            "transactions",
            "alerts",
            "pattern_alerts",
            "pattern_alert_transactions"
        ]

        for table in tables:
            csv_file = os.path.join(csv_dir, f"{table}.csv")
            if not os.path.exists(csv_file) and os.path.exists(csv_file + ".gz"):
                csv_file = csv_file + ".gz"

            if not os.path.exists(csv_file):
                logger.info(f"  Warning: {csv_file} not found, skipping...")
                continue

            logger.info(f"\n  Loading {table}...")

            # Read CSV to get column names
            df = pd.read_csv(csv_file, nrows=0)
            columns = ','.join(df.columns)

            # Count rows for progress
            with open_csv(csv_file) as counted:
                row_count = sum(1 for _ in counted) - 1  # -1 for header
            logger.info(f"     Rows to load: {row_count}")

            # Use COPY command for fast bulk loading
            # For transactions table, show progress
            if table == "transactions":
                logger.info("     Loading transactions in batches...")

                # Load in chunks and show progress
                chunk_size = 50000
                chunks_loaded = 0

                with open_csv(csv_file) as f:
                    # Skip header
                    next(f)

                    while True:
                        # Read chunk
                        lines = []
                        for _ in range(chunk_size):
                            try:
                                line = next(f)
                                lines.append(line)
                            except StopIteration:
                                break

                        if not lines:
                            break

                        # Load this chunk
                        from io import StringIO
                        chunk_data = StringIO(''.join(lines))
                        cursor.copy_expert(
                            sql.SQL("COPY {} ({}) FROM STDIN WITH (FORMAT CSV, NULL '')").format(
                                sql.Identifier(table),
                                sql.SQL(columns)
                            ),
                            chunk_data
                        )

                        chunks_loaded += len(lines)
                        logger.info(f"     Progress: {chunks_loaded:,} / {row_count:,} rows loaded ({chunks_loaded*100//row_count}%)")

                conn.commit()
            else:
                # For other tables, use regular COPY
                with open_csv(csv_file) as f:
                    # Skip header
                    next(f)
                    cursor.copy_expert(
                        sql.SQL("COPY {} ({}) FROM STDIN WITH (FORMAT CSV, NULL '')").format(
                            sql.Identifier(table),
                            sql.SQL(columns)
                        ),
                        f
                    )
                conn.commit()

            # Verify row count
            cursor.execute(sql.SQL("SELECT COUNT(*) FROM {}").format(sql.Identifier(table)))
            loaded_count = cursor.fetchone()[0]
            logger.info(f"     Loaded {loaded_count:,} rows")

        cursor.close()
        conn.close()

        logger.info("\n" + "=" * 80)
        logger.info("DATABASE INITIALIZATION COMPLETE!")
        logger.info("=" * 80)

        return True

    except Exception as e:
        logger.info(f"\nDatabase initialization failed: {e}")
        if conn:
            conn.rollback()
            conn.close()
        raise


def load_data_from_database():
    """
    Load alert data from PostgreSQL database.
    This is used in Kubernetes deployment instead of loading CSVs.
    Returns merged DataFrame of pattern_alerts and transaction_alerts.
    """
    try:
        conn = get_db_connection()

        # Query pattern alerts
        # Pattern alerts are linked to a main alert in the alerts table
        pattern_alerts_query = """
            SELECT
                pa.pattern_alert_id as alert_id,
                a.rule_id,
                pa.client_id,
                ARRAY_AGG(pat.transaction_id) as transaction_ids,
                a.summary,
                NULL as evidence_json,
                pa.window_start,
                pa.window_end,
                s.name as status,
                TRUE as isPatternAlert
            FROM pattern_alerts pa
            LEFT JOIN alerts a ON pa.alert_id = a.alert_id
            LEFT JOIN status s ON a.status_id = s.status_id
            LEFT JOIN pattern_alert_transactions pat ON pa.pattern_alert_id = pat.pattern_alert_id
            GROUP BY pa.pattern_alert_id, a.rule_id, pa.client_id, a.summary,
                     pa.window_start, pa.window_end, s.name
        """

        # Query transaction alerts (single-transaction alerts)
        transaction_alerts_query = """
            SELECT
                a.alert_id,
                a.rule_id,
                a.client_id,
                ARRAY[a.transaction_id] as transaction_ids,
                a.summary,
                NULL as evidence_json,
                a.timestamp as window_start,
                a.timestamp as window_end,
                s.name as status,
                FALSE as isPatternAlert
            FROM alerts a
            LEFT JOIN status s ON a.status_id = s.status_id
            WHERE a.alert_id NOT IN (SELECT alert_id FROM pattern_alerts WHERE alert_id IS NOT NULL)
        """

        logger.info("Loading alerts from database...")
        df_pattern = pd.read_sql(pattern_alerts_query, conn)
        df_transaction = pd.read_sql(transaction_alerts_query, conn)

        conn.close()

        # Merge both types of alerts
        df_merged = pd.concat([df_pattern, df_transaction], ignore_index=True)

        # Format timestamps
        df_merged['window_start'] = pd.to_datetime(df_merged['window_start'], errors='coerce')
        df_merged['window_start'] = df_merged['window_start'].dt.strftime('%Y-%m-%dT%H:%M:%SZ')
        df_merged['window_end'] = pd.to_datetime(df_merged['window_end'], errors='coerce')
        df_merged['window_end'] = df_merged['window_end'].dt.strftime('%Y-%m-%dT%H:%M:%SZ')

        logger.info(f"Loaded {len(df_merged)} alerts from database")

        return df_merged

    except Exception as e:
        logger.info(f"Error loading data from database: {e}")
        raise


def load_client_profiles_from_database():
    """
    Load client profiles from PostgreSQL database.
    Returns DataFrame of client data.
    """
    try:
        conn = get_db_connection()

        query = """
            SELECT
                client_id as "Client_ID",
                risk_rating as "Client_Risk_Rating",
                opened_date as "Opening_Date",
                status as "Status",
                aum as "AUM",
                domicile as "Domicile",
                nationality as "Nationality",
                country_of_business as "Country_of_business",
                expected_monthly_turnover as "Expected_Monthly_Turnover"
            FROM clients
        """

        df = pd.read_sql(query, conn)
        conn.close()

        return df

    except Exception as e:
        logger.info(f"Error loading client profiles: {e}")
        return pd.DataFrame()

def load_from_db(string_query, params=None):
    """Generic function to load data from database. Use params (dict or sequence) for parameterized queries."""
    try:
        conn = get_db_connection()
        df = pd.read_sql(string_query, conn, params=params)
        conn.close()
        return df
    except Exception as e:
        logger.info(f"Error loading data from database: {e}")
        return pd.DataFrame()

def apply_demo_seed():
    """Apply the idempotent demo baseline (statuses, comments, smoothed dates).

    Looks for demo_seed.sql next to the app (container) or one level up (local).
    A failure is logged but never stops the API from starting.
    """
    here = os.path.dirname(__file__)
    candidates = [
        os.path.join(here, "demo_seed.sql"),
        os.path.join(os.path.dirname(here), "demo_seed.sql"),
    ]
    seed_path = next((p for p in candidates if os.path.exists(p)), None)
    if seed_path is None:
        logger.info("Demo seed file not found, skipping")
        return

    conn = None
    try:
        conn = get_db_connection()
        with open(seed_path, "r", encoding="utf8") as f:
            seed_sql = f.read()
        cursor = conn.cursor()
        cursor.execute(seed_sql)
        conn.commit()
        cursor.close()
        logger.info("Demo seed applied")
    except Exception as e:
        if conn:
            conn.rollback()
        logger.info(f"Demo seed failed: {e}")
    finally:
        if conn:
            conn.close()
