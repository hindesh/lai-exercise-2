# Customer Churn Pipeline & Dashboard

This repository contains an end-to-end machine learning pipeline and a real-time Next.js dashboard for predicting customer churn.

## 📁 Repository Structure

- `/solution_exercise_2`: Python code for offline ML, data cleaning, feature engineering, and model training.
- `/web`: Next.js frontend (App Router) + Tailwind CSS + Recharts and Next.js API routes (`/api/predict`, `/api/ingest`, etc.).
- `/data`: Raw datasets, including the original `customer_data.csv`.
- `/artifacts`: JSON and CSV outputs exported from the Python ML pipeline, consumed by the Next.js app.

## 🏗️ Architecture

We implemented **Architecture A (Stateless Edge ML)**:
Models are trained offline via Python (`scikit-learn`). The coefficients, intercepts, and scaler parameters of the Logistic Regression model are exported to `model.json`. The Next.js API route (`/api/predict`) performs inference in pure TypeScript (calculating the dot product and sigmoid function) using these parameters.

**Why?** This eliminates the need for a heavy Python backend in production, allowing the dashboard and scoring API to run extremely fast on Vercel's edge network.

## 🚀 How to Run Locally

### 1. Offline ML Pipeline (Python)
If you want to re-train the models or re-generate the artifacts:
```bash
# Create and activate a virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install requirements
pip install pandas numpy scikit-learn matplotlib seaborn

# Run the pipeline
cd solution_exercise_2
python churn_prediction.py
```
This will train the models, generate PNG charts, and output JSON artifacts to the `/artifacts` folder.

### 2. Next.js Dashboard
```bash
cd web

# Install dependencies
npm install

# Run the development server
npm run dev
```
Open `http://localhost:3000` to view the dashboard. The application uses a local SQLite database for data ingestion and falls back to the generated `scored_customers.csv` if the database is empty.

## 📝 Details & Writeup
Please refer to `WRITEUP.md` for a detailed breakdown of the bug fixes applied to the starter code, the strategy for handling class imbalance, threshold tuning rationale, and actionable business recommendations based on feature importance.
