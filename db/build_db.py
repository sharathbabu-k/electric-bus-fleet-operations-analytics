"""Build SQLite database from synthetic CSV datasets."""

from __future__ import annotations

import os
import sqlite3
import pandas as pd


def build_database(project_dir: str) -> str:
    """Create and populate fleet_operations.db from CSVs in data/."""
    data_dir = os.path.join(project_dir, "data")
    sql_path = os.path.join(project_dir, "sql", "schema.sql")
    db_path = os.path.join(data_dir, "fleet_operations.db")

    if os.path.exists(db_path):
        os.remove(db_path)

    conn = sqlite3.connect(db_path)
    try:
        with open(sql_path, "r", encoding="utf-8") as f:
            conn.executescript(f.read())

        tables = [
            "depots",
            "routes",
            "buses",
            "daily_operations",
            "charging_sessions",
            "maintenance_records",
        ]
        for table in tables:
            csv_path = os.path.join(data_dir, f"{table}.csv")
            df = pd.read_csv(csv_path)
            df.to_sql(table, conn, if_exists="append", index=False)

        conn.commit()
    finally:
        conn.close()

    return db_path


if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    db = build_database(root)
    print(f"Built SQLite database at: {db}")
