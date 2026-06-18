import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { predictChurn } from '@/lib/ml'
import { parse } from 'csv-parse/sync'

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 })
    }

    const text = await file.text()

    // Parse CSV
    const records = parse(text, {
      columns: true,
      skip_empty_lines: true
    }) as any[]

    const sql = await getDb()

    // Build a batch of parameterized upserts and run them in one transaction.
    const queries = []

    for (const row of records) {
      const account_age_days = parseInt(row.account_age_days) || 0
      const monthly_spend = parseFloat(row.monthly_spend) || 0
      const num_orders_last_90d = parseInt(row.num_orders_last_90d) || 0
      const avg_order_value = parseFloat(row.avg_order_value) || 0
      const support_tickets_raised = parseInt(row.support_tickets_raised) || 0
      const days_since_last_login = parseInt(row.days_since_last_login) || 0
      const pages_per_session = parseFloat(row.pages_per_session) || 0
      const churned = parseInt(row.churned) || 0

      queries.push(sql`
        INSERT INTO customers (
          customer_id, region, device_type, subscription_plan, account_age_days,
          monthly_spend, num_orders_last_90d, avg_order_value, support_tickets_raised,
          days_since_last_login, pages_per_session, churned
        ) VALUES (
          ${row.customer_id}, ${row.region}, ${row.device_type}, ${row.subscription_plan}, ${account_age_days},
          ${monthly_spend}, ${num_orders_last_90d}, ${avg_order_value}, ${support_tickets_raised},
          ${days_since_last_login}, ${pages_per_session}, ${churned}
        )
        ON CONFLICT (customer_id) DO UPDATE SET
          region = excluded.region,
          device_type = excluded.device_type,
          subscription_plan = excluded.subscription_plan,
          account_age_days = excluded.account_age_days,
          monthly_spend = excluded.monthly_spend,
          num_orders_last_90d = excluded.num_orders_last_90d,
          avg_order_value = excluded.avg_order_value,
          support_tickets_raised = excluded.support_tickets_raised,
          days_since_last_login = excluded.days_since_last_login,
          pages_per_session = excluded.pages_per_session,
          churned = excluded.churned
      `)

      const { proba, risk_band } = predictChurn({
        region: row.region,
        device_type: row.device_type,
        subscription_plan: row.subscription_plan,
        account_age_days,
        monthly_spend,
        num_orders_last_90d,
        avg_order_value,
        support_tickets_raised,
        days_since_last_login,
        pages_per_session
      })

      queries.push(sql`
        INSERT INTO predictions (customer_id, churn_proba, risk_band, scored_at)
        VALUES (${row.customer_id}, ${proba}, ${risk_band}, now())
        ON CONFLICT (customer_id) DO UPDATE SET
          churn_proba = excluded.churn_proba,
          risk_band = excluded.risk_band,
          scored_at = now()
      `)
    }

    await sql.transaction(queries)

    return NextResponse.json({ success: true, ingested: records.length })
  } catch (error: any) {
    console.error(error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
