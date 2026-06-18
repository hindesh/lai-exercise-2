import sqlite3 from 'sqlite3'
import { open, Database } from 'sqlite'
import path from 'path'

let db: Database | null = null

export async function getDb() {
  if (db) return db

  // On Vercel the bundle filesystem is read-only; only /tmp is writable.
  // Locally we keep the DB in the project dir for convenience.
  const dbPath = process.env.VERCEL
    ? path.join('/tmp', 'database.sqlite')
    : path.resolve(process.cwd(), 'database.sqlite')
  db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  })

  // Initialize schema
  await db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      customer_id TEXT PRIMARY KEY,
      region TEXT,
      device_type TEXT,
      subscription_plan TEXT,
      account_age_days INTEGER,
      monthly_spend REAL,
      num_orders_last_90d INTEGER,
      avg_order_value REAL,
      support_tickets_raised INTEGER,
      days_since_last_login INTEGER,
      pages_per_session REAL,
      churned INTEGER
    );

    CREATE TABLE IF NOT EXISTS predictions (
      customer_id TEXT PRIMARY KEY,
      churn_proba REAL,
      risk_band TEXT,
      scored_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(customer_id) REFERENCES customers(customer_id)
    );
  `)

  return db
}
