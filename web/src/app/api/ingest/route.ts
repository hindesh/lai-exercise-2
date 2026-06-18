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
    })

    const db = await getDb()

    // Begin transaction for bulk insert
    await db.exec('BEGIN TRANSACTION')

    let ingested = 0

    try {
      for (const row of records as any[]) {
        // Clean and prepare numeric values
        const monthly_spend = parseFloat(row.monthly_spend) || 0
        const avg_order_value = parseFloat(row.avg_order_value) || 0
        const pages_per_session = parseFloat(row.pages_per_session) || 0

        // Upsert customer
        await db.run(`
          INSERT INTO customers (
            customer_id, region, device_type, subscription_plan, account_age_days,
            monthly_spend, num_orders_last_90d, avg_order_value, support_tickets_raised,
            days_since_last_login, pages_per_session, churned
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(customer_id) DO UPDATE SET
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
        `, [
          row.customer_id, row.region, row.device_type, row.subscription_plan,
          parseInt(row.account_age_days) || 0, monthly_spend, parseInt(row.num_orders_last_90d) || 0,
          avg_order_value, parseInt(row.support_tickets_raised) || 0, parseInt(row.days_since_last_login) || 0,
          pages_per_session, parseInt(row.churned) || 0
        ])

        // Score customer
        const customerToScore = {
          region: row.region,
          device_type: row.device_type,
          subscription_plan: row.subscription_plan,
          account_age_days: parseInt(row.account_age_days) || 0,
          monthly_spend,
          num_orders_last_90d: parseInt(row.num_orders_last_90d) || 0,
          avg_order_value,
          support_tickets_raised: parseInt(row.support_tickets_raised) || 0,
          days_since_last_login: parseInt(row.days_since_last_login) || 0,
          pages_per_session
        }

        const { proba, risk_band } = predictChurn(customerToScore)

        // Upsert prediction
        await db.run(`
          INSERT INTO predictions (customer_id, churn_proba, risk_band, scored_at)
          VALUES (?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(customer_id) DO UPDATE SET
            churn_proba = excluded.churn_proba,
            risk_band = excluded.risk_band,
            scored_at = CURRENT_TIMESTAMP
        `, [row.customer_id, proba, risk_band])

        ingested++
      }
      
      await db.exec('COMMIT')
    } catch (e) {
      await db.exec('ROLLBACK')
      throw e
    }

    return NextResponse.json({ success: true, ingested })
  } catch (error: any) {
    console.error(error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
