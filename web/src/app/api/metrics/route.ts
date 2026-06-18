import { NextResponse } from 'next/server'
import { getMetrics } from '@/lib/ml'
import path from 'path'
import fs from 'fs'

export async function GET() {
  try {
    const metrics = getMetrics()

    // Also read summary
    const summaryPath = path.resolve(process.cwd(), 'artifacts/summary.json')
    const summary = fs.existsSync(summaryPath) ? JSON.parse(fs.readFileSync(summaryPath, 'utf-8')) : {}

    // Read chart data
    const rocPath = path.resolve(process.cwd(), 'artifacts/roc_points.json')
    const rocPoints = fs.existsSync(rocPath) ? JSON.parse(fs.readFileSync(rocPath, 'utf-8')) : []

    const featPath = path.resolve(process.cwd(), 'artifacts/feature_importance.json')
    const featImp = fs.existsSync(featPath) ? JSON.parse(fs.readFileSync(featPath, 'utf-8')) : {}

    const planPath = path.resolve(process.cwd(), 'artifacts/churn_by_plan.json')
    const planChurn = fs.existsSync(planPath) ? JSON.parse(fs.readFileSync(planPath, 'utf-8')) : {}

    const regionPath = path.resolve(process.cwd(), 'artifacts/churn_by_region.json')
    const regionChurn = fs.existsSync(regionPath) ? JSON.parse(fs.readFileSync(regionPath, 'utf-8')) : {}

    const cmPath = path.resolve(process.cwd(), 'artifacts/confusion_matrix.json')
    const confusionMatrix = fs.existsSync(cmPath) ? JSON.parse(fs.readFileSync(cmPath, 'utf-8')) : []

    return NextResponse.json({
      metrics,
      summary,
      rocPoints,
      featImp,
      planChurn,
      regionChurn,
      confusionMatrix
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Failed to load metrics' }, { status: 500 })
  }
}
