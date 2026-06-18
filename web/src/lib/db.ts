import { neon, NeonQueryFunction } from '@neondatabase/serverless'

// Lazy init: calling neon() at module load would throw during `next build`
// when DATABASE_URL isn't set yet (e.g. first deploy before provisioning).
let sql: NeonQueryFunction<false, false> | null = null
let schemaReady: Promise<void> | null = null

function getSql() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set')
  }
  if (!sql) {
    sql = neon(process.env.DATABASE_URL)
  }
  return sql
}

async function ensureSchema(db: NeonQueryFunction<false, false>) {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db`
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
        )
      `
      await db`
        CREATE TABLE IF NOT EXISTS predictions (
          customer_id TEXT PRIMARY KEY REFERENCES customers(customer_id),
          churn_proba REAL,
          risk_band TEXT,
          scored_at TIMESTAMPTZ DEFAULT now()
        )
      `
    })()
  }
  await schemaReady
}

// Returns a ready-to-use Neon SQL tagged-template function with the schema
// guaranteed to exist.
export async function getDb() {
  const db = getSql()
  await ensureSchema(db)
  return db
}
