'use client'

import React, { useState, useEffect } from 'react'
import { UploadCloud, Users, Activity, Target, AlertTriangle, PlayCircle } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
  LineChart, Line
} from 'recharts'

export default function Dashboard() {
  const [metricsData, setMetricsData] = useState<any>(null)
  const [customers, setCustomers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [riskFilter, setRiskFilter] = useState('')
  const [uploading, setUploading] = useState(false)
  
  // Prediction form state
  const [predictForm, setPredictForm] = useState({
    region: 'Central',
    device_type: 'Desktop',
    subscription_plan: 'Basic',
    account_age_days: 30,
    monthly_spend: 50,
    num_orders_last_90d: 2,
    avg_order_value: 25,
    support_tickets_raised: 0,
    days_since_last_login: 2,
    pages_per_session: 5
  })
  const [predictResult, setPredictResult] = useState<any>(null)

  const fetchData = async () => {
    setLoading(true)
    try {
      const mRes = await fetch('/api/metrics')
      const mData = await mRes.json()
      setMetricsData(mData)

      const cRes = await fetch(`/api/customers${riskFilter ? `?risk=${riskFilter}` : ''}`)
      const cData = await cRes.json()
      setCustomers(cData.customers || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [riskFilter])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return
    setUploading(true)
    const formData = new FormData()
    formData.append('file', e.target.files[0])
    
    try {
      const res = await fetch('/api/ingest', { method: 'POST', body: formData })
      const data = await res.json()
      if (data.success) {
        alert(`Ingested ${data.ingested} records successfully!`)
        fetchData()
      } else {
        alert(`Error: ${data.error}`)
      }
    } catch (err) {
      alert('Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(predictForm)
      })
      const data = await res.json()
      setPredictResult(data)
    } catch (err) {
      alert('Prediction failed')
    }
  }

  if (loading && !metricsData) return <div className="flex h-screen items-center justify-center text-xl animate-pulse">Loading Dashboard...</div>

  const { metrics, summary, rocPoints, featImp, planChurn, regionChurn } = metricsData || {}

  // Format chart data
  const formatDictToChart = (dict: any, nameKey = 'name', valKey = 'value') => 
    Object.keys(dict || {}).map(k => ({ [nameKey]: k, [valKey]: dict[k] }))

  const planChartData = formatDictToChart(planChurn, 'plan', 'churnRate')
  const regionChartData = formatDictToChart(regionChurn, 'region', 'churnRate')
  
  // Sort feature importance descending
  const featChartData = formatDictToChart(featImp, 'feature', 'importance')
    .sort((a, b) => b.importance - a.importance)

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      
      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center">
        <div>
          <h1 className="text-4xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400 tracking-tight">
            Churn Intelligence
          </h1>
          <p className="text-gray-400 mt-2">Real-time customer risk prediction and analysis</p>
        </div>
        
        {/* INGEST PANEL */}
        <div className="glass-card p-4 flex items-center space-x-4 mt-4 md:mt-0">
          <div>
            <p className="text-sm font-semibold text-gray-300">Data Ingestion</p>
            <p className="text-xs text-gray-500">Upload new CSV to score</p>
          </div>
          <label className="glass-button flex items-center space-x-2 cursor-pointer">
            <UploadCloud size={18} />
            <span>{uploading ? 'Uploading...' : 'Upload CSV'}</span>
            <input type="file" accept=".csv" className="hidden" onChange={handleUpload} disabled={uploading} />
          </label>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-card p-6 flex items-center space-x-4">
          <div className="p-3 bg-blue-500/20 rounded-full text-blue-400"><Activity size={24} /></div>
          <div>
            <p className="text-sm text-gray-400">Overall Churn Rate</p>
            <p className="text-2xl font-bold">{(summary?.overall_churn_rate * 100)?.toFixed(1)}%</p>
          </div>
        </div>
        <div className="glass-card p-6 flex items-center space-x-4">
          <div className="p-3 bg-emerald-500/20 rounded-full text-emerald-400"><Users size={24} /></div>
          <div>
            <p className="text-sm text-gray-400">Total Customers</p>
            <p className="text-2xl font-bold">{summary?.n_customers?.toLocaleString()}</p>
          </div>
        </div>
        <div className="glass-card p-6 flex items-center space-x-4">
          <div className="p-3 bg-red-500/20 rounded-full text-red-400"><AlertTriangle size={24} /></div>
          <div>
            <p className="text-sm text-gray-400">High Risk (Table)</p>
            <p className="text-2xl font-bold">{customers.filter(c => c.risk_band === 'high').length}</p>
          </div>
        </div>
        <div className="glass-card p-6 flex items-center space-x-4">
          <div className="p-3 bg-purple-500/20 rounded-full text-purple-400"><Target size={24} /></div>
          <div>
            <p className="text-sm text-gray-400">Best Model AUC</p>
            <p className="text-2xl font-bold">{metrics?.['Random Forest']?.auc?.toFixed(3)}</p>
          </div>
        </div>
      </div>

      {/* CHARTS ROW 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 h-96">
          <h3 className="text-lg font-semibold mb-4 text-gray-200">Churn Rate by Subscription Plan</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={planChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="plan" stroke="#888" />
              <YAxis stroke="#888" />
              <RechartsTooltip contentStyle={{ backgroundColor: '#1f2937', border: 'none' }} />
              <Bar dataKey="churnRate" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card p-6 h-96">
          <h3 className="text-lg font-semibold mb-4 text-gray-200">Feature Importance (Top 10)</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={featChartData.slice(0, 10)} layout="vertical" margin={{ left: 40 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis type="number" stroke="#888" />
              <YAxis dataKey="feature" type="category" stroke="#888" fontSize={12} />
              <RechartsTooltip contentStyle={{ backgroundColor: '#1f2937', border: 'none' }} />
              <Bar dataKey="importance" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* CHARTS ROW 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 h-96">
          <h3 className="text-lg font-semibold mb-4 text-gray-200">ROC Curve</h3>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rocPoints}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="fpr" type="number" stroke="#888" domain={[0, 1]} />
              <YAxis dataKey="tpr" type="number" stroke="#888" domain={[0, 1]} />
              <RechartsTooltip contentStyle={{ backgroundColor: '#1f2937', border: 'none' }} />
              <Line type="monotone" dataKey="tpr" stroke="#10b981" dot={false} strokeWidth={3} />
              <Line type="monotone" dataKey="fpr" stroke="#6b7280" dot={false} strokeWidth={2} strokeDasharray="5 5" />
            </LineChart>
          </ResponsiveContainer>
        </div>
        
        {/* LIVE PREDICTION FORM */}
        <div className="glass-card p-6 flex flex-col h-96">
          <h3 className="text-lg font-semibold mb-4 text-gray-200 flex items-center"><PlayCircle className="mr-2" /> Simulate Customer Score</h3>
          <form onSubmit={handlePredict} className="flex-1 overflow-y-auto pr-2 space-y-4 custom-scrollbar">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-gray-400">Plan</label>
                <select className="glass-input w-full mt-1" value={predictForm.subscription_plan} onChange={e => setPredictForm({...predictForm, subscription_plan: e.target.value})}>
                  <option className="bg-gray-800">Free</option><option className="bg-gray-800">Basic</option><option className="bg-gray-800">Premium</option><option className="bg-gray-800">Enterprise</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-400">Monthly Spend</label>
                <input type="number" className="glass-input w-full mt-1" value={predictForm.monthly_spend} onChange={e => setPredictForm({...predictForm, monthly_spend: +e.target.value})} />
              </div>
              <div>
                <label className="text-xs text-gray-400">Days Since Login</label>
                <input type="number" className="glass-input w-full mt-1" value={predictForm.days_since_last_login} onChange={e => setPredictForm({...predictForm, days_since_last_login: +e.target.value})} />
              </div>
              <div>
                <label className="text-xs text-gray-400">Support Tickets</label>
                <input type="number" className="glass-input w-full mt-1" value={predictForm.support_tickets_raised} onChange={e => setPredictForm({...predictForm, support_tickets_raised: +e.target.value})} />
              </div>
            </div>
            <button type="submit" className="glass-button w-full mt-4">Score Now</button>
          </form>
          
          {predictResult && (
            <div className={`mt-4 p-4 rounded-lg border flex justify-between items-center ${predictResult.risk_band === 'high' ? 'bg-red-500/20 border-red-500/50 text-red-200' : predictResult.risk_band === 'medium' ? 'bg-yellow-500/20 border-yellow-500/50 text-yellow-200' : 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'}`}>
              <div>
                <p className="text-xs uppercase font-bold tracking-wider opacity-80">Risk Band</p>
                <p className="text-xl font-bold capitalize">{predictResult.risk_band}</p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase font-bold tracking-wider opacity-80">Probability</p>
                <p className="text-xl font-bold">{(predictResult.proba * 100).toFixed(1)}%</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* DATA TABLE */}
      <div className="glass-card p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-lg font-semibold text-gray-200">At-Risk Customers</h3>
          <select className="glass-input" value={riskFilter} onChange={e => setRiskFilter(e.target.value)}>
            <option className="bg-gray-800" value="">All Risks</option>
            <option className="bg-gray-800" value="high">High Risk</option>
            <option className="bg-gray-800" value="medium">Medium Risk</option>
            <option className="bg-gray-800" value="low">Low Risk</option>
          </select>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-300">
            <thead className="text-xs text-gray-400 uppercase bg-black/20">
              <tr>
                <th className="px-4 py-3 rounded-tl-lg">Customer ID</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Spend</th>
                <th className="px-4 py-3">Tickets</th>
                <th className="px-4 py-3">Proba</th>
                <th className="px-4 py-3 rounded-tr-lg">Risk Band</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c, i) => (
                <tr key={i} className="border-b border-gray-800 hover:bg-white/5 transition-colors">
                  <td className="px-4 py-3 font-medium text-white">{c.customer_id}</td>
                  <td className="px-4 py-3">{c.subscription_plan}</td>
                  <td className="px-4 py-3">${Number(c.monthly_spend).toFixed(2)}</td>
                  <td className="px-4 py-3">{c.support_tickets_raised}</td>
                  <td className="px-4 py-3">{(Number(c.churn_proba) * 100).toFixed(1)}%</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${c.risk_band === 'high' ? 'bg-red-500/20 text-red-400' : c.risk_band === 'medium' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                      {c.risk_band}
                    </span>
                  </td>
                </tr>
              ))}
              {customers.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-500">No customers found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
