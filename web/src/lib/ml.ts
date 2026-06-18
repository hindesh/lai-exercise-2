import fs from 'fs'
import path from 'path'

// Read the exported model artifacts (bundled inside the app so they ship to Vercel)
const artifactsDir = path.resolve(process.cwd(), 'artifacts')

export function getModelData() {
  const modelPath = path.join(artifactsDir, 'model.json')
  if (!fs.existsSync(modelPath)) {
    throw new Error('model.json not found in artifacts directory.')
  }
  return JSON.parse(fs.readFileSync(modelPath, 'utf-8'))
}

export function getMetrics() {
  const metricsPath = path.join(artifactsDir, 'metrics.json')
  if (!fs.existsSync(metricsPath)) return null
  return JSON.parse(fs.readFileSync(metricsPath, 'utf-8'))
}

export function predictChurn(customer: any) {
  const model = getModelData()
  const { coefficients, intercept, scaler_mean, scaler_scale, features } = model

  // Encoding mappings
  const regionEnc: Record<string, number> = { 'Central': 0, 'East': 1, 'North': 2, 'South': 3, 'West': 4 }
  const deviceEnc: Record<string, number> = { 'Desktop': 0, 'Mobile': 1, 'Tablet': 2 }
  const subEnc: Record<string, number> = { 'Basic': 0, 'Enterprise': 1, 'Free': 2, 'Premium': 3 }

  // Derived features
  const spend_per_order = customer.monthly_spend / ((customer.num_orders_last_90d || 0) + 1)
  const engagement_score = customer.pages_per_session / ((customer.days_since_last_login || 0) + 1)
  const support_ticket_rate = customer.support_tickets_raised / ((customer.account_age_days || 0) / 30 + 1)

  const featureVector: number[] = []

  for (const feature of features) {
    let val = 0
    switch (feature) {
      case 'region_enc': val = regionEnc[customer.region] ?? 0; break;
      case 'device_enc': val = deviceEnc[customer.device_type] ?? 0; break;
      case 'sub_enc': val = subEnc[customer.subscription_plan] ?? 2; break; // default to Free
      case 'account_age_days': val = customer.account_age_days; break;
      case 'monthly_spend': val = customer.monthly_spend; break;
      case 'num_orders_last_90d': val = customer.num_orders_last_90d; break;
      case 'avg_order_value': val = customer.avg_order_value; break;
      case 'support_tickets_raised': val = customer.support_tickets_raised; break;
      case 'days_since_last_login': val = customer.days_since_last_login; break;
      case 'pages_per_session': val = customer.pages_per_session; break;
      case 'spend_per_order': val = spend_per_order; break;
      case 'engagement_score': val = engagement_score; break;
      case 'support_ticket_rate': val = support_ticket_rate; break;
    }
    featureVector.push(val)
  }

  // Scale and dot product
  let z = intercept
  for (let i = 0; i < features.length; i++) {
    const scaledVal = (featureVector[i] - scaler_mean[i]) / scaler_scale[i]
    z += scaledVal * coefficients[i]
  }

  // Sigmoid
  const proba = 1 / (1 + Math.exp(-z))

  let risk_band = 'low'
  if (proba >= 0.7) risk_band = 'high'
  else if (proba >= 0.3) risk_band = 'medium'

  return { proba, risk_band }
}
