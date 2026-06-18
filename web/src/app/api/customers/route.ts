import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import fs from 'fs'
import path from 'path'
import { parse } from 'csv-parse/sync'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const risk = searchParams.get('risk')

    // Since we want this to work without manually uploading CSV first for the demo,
    // if the DB is empty, let's load from the exported artifacts/scored_customers.csv
    
    let dbWorks = false
    let rows: any[] = []
    
    try {
      const sql = await getDb()
      const dbRows = risk
        ? await sql`
            SELECT c.*, p.churn_proba, p.risk_band
            FROM customers c
            JOIN predictions p ON c.customer_id = p.customer_id
            WHERE p.risk_band = ${risk}
            ORDER BY p.churn_proba DESC
            LIMIT 100
          `
        : await sql`
            SELECT c.*, p.churn_proba, p.risk_band
            FROM customers c
            JOIN predictions p ON c.customer_id = p.customer_id
            ORDER BY p.churn_proba DESC
            LIMIT 100
          `

      if (dbRows.length > 0) {
        dbWorks = true
        rows = dbRows
      }
    } catch (e) {
      console.warn('DB error or empty, falling back to CSV', e)
    }

    if (!dbWorks) {
      // Fallback: Read from artifacts/scored_customers.csv
      const csvPath = path.resolve(process.cwd(), 'artifacts/scored_customers.csv')
      if (fs.existsSync(csvPath)) {
        const text = fs.readFileSync(csvPath, 'utf-8')
        const records = parse(text, { columns: true, skip_empty_lines: true })
        rows = records
          .filter((r: any) => risk ? r.risk_band === risk : true)
          .sort((a: any, b: any) => parseFloat(b.churn_proba) - parseFloat(a.churn_proba))
          .slice(0, 100)
      }
    }

    return NextResponse.json({ customers: rows })
  } catch (error: any) {
    console.error(error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
