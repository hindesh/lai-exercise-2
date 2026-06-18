import { NextRequest, NextResponse } from 'next/server'
import { predictChurn } from '@/lib/ml'

export async function POST(req: NextRequest) {
  try {
    const customer = await req.json()
    const { proba, risk_band } = predictChurn(customer)
    return NextResponse.json({ proba, risk_band })
  } catch (error: any) {
    console.error(error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
