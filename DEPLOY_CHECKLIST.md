# Churn Pipeline + Dashboard — Build & Deploy Checklist

**Goal:** Data ingestion pipeline → ML scoring → live dashboard, deployed on Vercel.
**Default stack:** Python (offline ML) · Next.js + TypeScript + Tailwind (dashboard) · Recharts (charts) · Neon Postgres (storage, via Vercel Marketplace) · Vercel (hosting).

**Key decision — how to serve the model:**
- [ ] **(A, recommended)** Export Logistic Regression coefficients + scaler params → JSON; do inference in TypeScript (dot product + sigmoid). No Python in prod.
- [ ] **(B, upgrade)** Ship `api/predict.py` Vercel Python function that loads a pickled sklearn model (needed if you want RandomForest live).

---

## Phase 0 — Repo & scope
- [ ] Create GitHub repo; decide monorepo layout:
      `/ml` (offline Python), `/web` (Next.js app), `/data` (raw CSV), `/artifacts` (exported model + metrics JSON).
- [ ] `git init`, add `.gitignore` (`__pycache__`, `.venv`, `node_modules`, `.env*`, `*.pkl` if large).
- [ ] Decide architecture A or B above and write it in the README.

## Phase 1 — Offline ML (this IS the exercise — do it well)
- [ ] Python venv + `pip install pandas numpy scikit-learn matplotlib seaborn`.
- [ ] EDA: shape, dtypes, missing values, churn rate overall + by `subscription_plan` / `region`.
- [ ] Cleaning: fix impossible values, handle outliers (document method), impute missing (justify per column).
- [ ] **Fix the 3 planted bugs** in `churn_prediction.py` (in-place `.sort()`, `roc_auc_score` on labels not proba, plotting unsorted importances) — note each fix in the writeup.
- [ ] Address class imbalance (class weights / resampling / threshold tuning) — state your choice.
- [ ] Engineer ≥1 feature (e.g. `engagement_score`, `spend_per_order`).
- [ ] Train ≥2 models; report Precision/Recall/F1/ROC-AUC; ROC curve; confusion matrix.
- [ ] Pick a decision threshold tied to business cost (missed churner vs wasted offer), not default 0.5.
- [ ] **Export artifacts to `/artifacts`:**
  - [ ] `metrics.json` (per-model precision/recall/f1/auc, chosen threshold).
  - [ ] `roc_points.json`, `confusion_matrix.json`, `feature_importance.json`.
  - [ ] `churn_by_plan.json`, `churn_by_region.json`, summary KPIs (`overall_churn_rate`, `n_customers`).
  - [ ] `model.json` — LR coefficients + intercept + scaler mean/scale + feature order (for architecture A).
  - [ ] `scored_customers.csv/json` — every customer with churn probability + risk band.

## Phase 2 — Data ingestion pipeline
- [ ] Provision storage: `vercel:marketplace` → add **Neon Postgres** (or Vercel Blob if you only need files).
- [ ] Define schema: `customers` (raw/clean fields) + `predictions` (customer_id, churn_proba, risk_band, scored_at).
- [ ] Write an **ingestion route** `POST /api/ingest`: accept CSV upload (or read from Blob), validate/clean rows, upsert into `customers`.
- [ ] Write a **scoring step**: on ingest, run inference (TS model or Python fn) and write to `predictions`.
- [ ] (Optional, impressive) make ingest idempotent + add a "last ingested at / row count" status the dashboard can read.

## Phase 3 — App scaffold & API
- [ ] `npx create-next-app@latest web` (App Router, TypeScript, Tailwind).
- [ ] `vercel:env` / `.env.local`: add `DATABASE_URL` (Neon).
- [ ] API routes:
  - [ ] `GET /api/metrics` → reads `metrics.json` / DB aggregates.
  - [ ] `GET /api/customers?risk=high` → at-risk table from `predictions`.
  - [ ] `POST /api/predict` → score a single customer (TS inference for A, or Python fn for B).
  - [ ] `POST /api/ingest` → Phase 2 pipeline.
- [ ] Verify model JSON inference matches Python output on a few rows (sanity check — must match).

## Phase 4 — Dashboard UI
- [ ] **KPI cards:** overall churn rate, # customers, # high-risk, best model AUC.
- [ ] **Charts (Recharts):** churn rate by plan + by region (bar), ROC curve (line), confusion matrix (grid/heatmap), feature importance (horizontal bar).
- [ ] **At-risk customers table:** sortable, filter by risk band, show top churn drivers per row if you have them.
- [ ] **"Score a customer" form:** inputs → `POST /api/predict` → probability + risk band live.
- [ ] **Ingest panel:** upload CSV → calls `/api/ingest` → shows updated counts.
- [ ] Loading/empty/error states; mobile-friendly layout.

## Phase 5 — Deploy to Vercel
- [ ] `vercel:deploy` (preview) → check it builds and pages render with real data.
- [ ] Set env vars in Vercel project (`vercel:env`); confirm DB connection works in prod (not just local).
- [ ] If using architecture B: confirm `api/predict.py` is under the serverless size limit and cold start is acceptable.
- [ ] Promote to production (`/deploy prod`); verify the live URL end-to-end (ingest → score → dashboard).

## Phase 6 — Polish & submission
- [ ] `WRITEUP.md`: decisions, the 3 bug fixes, imbalance strategy, metric choice + why, threshold rationale, business recommendations.
- [ ] README: architecture diagram, how to run `/ml` offline, how to run `/web`, the live URL.
- [ ] All offline plots saved as `.png` (exercise checklist requires it).
- [ ] Make repo public / share link + live Vercel URL.

---

### Notes / gotchas
- **Don't** try to train scikit-learn models on Vercel — train locally, ship artifacts.
- Architecture A keeps the deploy trivial and fast; only reach for Python functions if you truly need tree-model inference live.
- Keep raw CSV in `/data` for reproducibility, but serve the dashboard from cleaned/scored data so it's fast.
- Helpful Vercel skills: `vercel:nextjs`, `vercel:vercel-storage`, `vercel:env-vars`, `vercel:deploy`, `vercel:shadcn` (nice UI fast).
