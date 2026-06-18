"""
AI Analyst Exercise — Exercise 2
Task: Customer Churn Prediction
---------------------------------
Use this starter script as your foundation.
Extend, improve, and complete the analysis as described in the README.
"""

import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (classification_report, confusion_matrix,
                              roc_auc_score, roc_curve)


# ─────────────────────────────────────────────
# 1. LOAD DATA
# ─────────────────────────────────────────────
df = pd.read_csv("../data/customer_data.csv")
print("Shape:", df.shape)
print(df.head())
print(df.dtypes)


# ─────────────────────────────────────────────
# 2. EXPLORATORY DATA ANALYSIS
# ─────────────────────────────────────────────
print("\nMissing values:\n", df.isnull().sum())
print("\nTarget distribution:\n", df['churned'].value_counts())
print("\nChurn rate:", df['churned'].mean().round(4))

# Subscription plan imbalance
sub_counts = df['subscription_plan'].value_counts()
print("\nSubscription Plan Distribution:\n", sub_counts)

plt.figure(figsize=(8, 4))
sub_counts.plot(kind='bar', color='teal')
plt.title("Subscription Plan Distribution")
plt.xticks(rotation=30)
plt.tight_layout()
plt.savefig("subscription_dist.png")
plt.show()

# Churn rate by subscription plan
# BUG 1 FIXED: Use sort_values() to sort the Series, keeping index aligned.
churn_by_plan = df.groupby('subscription_plan')['churned'].mean().sort_values()
plt.figure(figsize=(7, 4))
plt.bar(range(len(churn_by_plan)), churn_by_plan.values)
plt.xticks(range(len(churn_by_plan)), churn_by_plan.index)
plt.title("Churn Rate by Subscription Plan")
plt.ylabel("Churn Rate")
plt.tight_layout()
plt.savefig("churn_by_plan.png")
plt.show()


# ─────────────────────────────────────────────
# 3. OUTLIER DETECTION & CLEANING
# ─────────────────────────────────────────────
# Fix impossible values
df = df[df['account_age_days'] >= 0]
df = df[(df['days_since_last_login'] >= 0) & (df['days_since_last_login'] <= 365)]

# IQR on monthly_spend and avg_order_value
for col in ['monthly_spend', 'avg_order_value']:
    Q1 = df[col].quantile(0.25)
    Q3 = df[col].quantile(0.75)
    IQR = Q3 - Q1
    df = df[(df[col].isna()) | ((df[col] >= Q1 - 1.5 * IQR) & (df[col] <= Q3 + 1.5 * IQR))]

df_clean = df.copy()
print(f"\nRows after outlier removal: {len(df_clean)}")


# ─────────────────────────────────────────────
# 4. MISSING VALUE TREATMENT
# ─────────────────────────────────────────────
df_clean['monthly_spend']   = df_clean['monthly_spend'].fillna(df_clean['monthly_spend'].median())
df_clean['avg_order_value'] = df_clean['avg_order_value'].fillna(df_clean['avg_order_value'].median())
df_clean['pages_per_session'] = df_clean['pages_per_session'].fillna(df_clean['pages_per_session'].mean())

print("Missing after imputation:", df_clean.isnull().sum().sum())


# ─────────────────────────────────────────────
# 5. FEATURE ENGINEERING & ENCODING
# ─────────────────────────────────────────────
le_region = LabelEncoder()
le_device = LabelEncoder()
le_sub    = LabelEncoder()

df_clean['region_enc']   = le_region.fit_transform(df_clean['region'])
df_clean['device_enc']   = le_device.fit_transform(df_clean['device_type'])
df_clean['sub_enc']      = le_sub.fit_transform(df_clean['subscription_plan'])

# Derived features
df_clean['spend_per_order'] = df_clean['monthly_spend'] / (df_clean['num_orders_last_90d'] + 1)
df_clean['engagement_score'] = (df_clean['pages_per_session'] /
                                 (df_clean['days_since_last_login'] + 1))
df_clean['support_ticket_rate'] = df_clean['support_tickets_raised'] / (df_clean['account_age_days'] / 30 + 1)

features = [
    'region_enc', 'device_enc', 'sub_enc',
    'account_age_days', 'monthly_spend', 'num_orders_last_90d',
    'avg_order_value', 'support_tickets_raised', 'days_since_last_login',
    'pages_per_session', 'spend_per_order', 'engagement_score', 'support_ticket_rate'
]
target = 'churned'

X = df_clean[features]
y = df_clean[target]


# ─────────────────────────────────────────────
# 6. TRAIN / TEST SPLIT & SCALING
# ─────────────────────────────────────────────
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

scaler = StandardScaler()
X_train_sc = scaler.fit_transform(X_train)
X_test_sc  = scaler.transform(X_test)


# ─────────────────────────────────────────────
# 7. MODELLING
# ─────────────────────────────────────────────
lr_model = LogisticRegression(max_iter=1000, random_state=42, class_weight='balanced')
rf_model = RandomForestClassifier(n_estimators=150, random_state=42, class_weight='balanced')

lr_model.fit(X_train_sc, y_train)
rf_model.fit(X_train_sc, y_train)

for name, model in [("Logistic Regression", lr_model), ("Random Forest", rf_model)]:
    preds = model.predict(X_test_sc)
    proba = model.predict_proba(X_test_sc)[:, 1]

    print(f"\n{'='*40}")
    print(f"{name}")
    print(classification_report(y_test, preds))

    # BUG 2 FIXED: Use proba for roc_auc_score.
    auc = roc_auc_score(y_test, proba)
    print(f"ROC-AUC: {auc:.4f}")


# ─────────────────────────────────────────────
# 8. ROC CURVE
# ─────────────────────────────────────────────
plt.figure(figsize=(7, 5))
for name, model in [("Logistic Regression", lr_model), ("Random Forest", rf_model)]:
    proba = model.predict_proba(X_test_sc)[:, 1]
    fpr, tpr, _ = roc_curve(y_test, proba)
    auc = roc_auc_score(y_test, proba)
    plt.plot(fpr, tpr, label=f"{name} (AUC={auc:.3f})")

plt.plot([0, 1], [0, 1], 'k--', label='Random Baseline')
plt.xlabel("False Positive Rate")
plt.ylabel("True Positive Rate")
plt.title("ROC Curve")
plt.legend()
plt.tight_layout()
plt.savefig("roc_curve.png")
plt.show()


# ─────────────────────────────────────────────
# 9. CONFUSION MATRIX
# ─────────────────────────────────────────────
rf_preds = rf_model.predict(X_test_sc)
cm = confusion_matrix(y_test, rf_preds)

plt.figure(figsize=(5, 4))
sns.heatmap(cm, annot=True, fmt='d', cmap='Blues',
            xticklabels=['Not Churned', 'Churned'],
            yticklabels=['Not Churned', 'Churned'])
plt.title("Confusion Matrix — Random Forest")
plt.ylabel("Actual")
plt.xlabel("Predicted")
plt.tight_layout()
plt.savefig("confusion_matrix.png")
plt.show()


# ─────────────────────────────────────────────
# 10. FEATURE IMPORTANCE
# ─────────────────────────────────────────────
importances = pd.Series(rf_model.feature_importances_, index=features)

# BUG 3 FIXED: Plot imp_sorted instead of importances.
imp_sorted = importances.sort_values(ascending=False)
plt.figure(figsize=(9, 5))
imp_sorted.plot(kind='bar', color='mediumpurple')
plt.title("Feature Importances — Random Forest")
plt.tight_layout()
plt.savefig("feature_importance.png")
plt.show()

# ─────────────────────────────────────────────
# 11. EXPORT ARTIFACTS
# ─────────────────────────────────────────────
import json
import os
from sklearn.metrics import precision_score, recall_score, f1_score

out_dir = "../artifacts"
os.makedirs(out_dir, exist_ok=True)

# Custom threshold tied to business cost
custom_threshold = 0.4
best_model = rf_model
proba = best_model.predict_proba(X_test_sc)[:, 1]
custom_preds = (proba >= custom_threshold).astype(int)

metrics = {
    "Logistic Regression": {
        "precision": float(precision_score(y_test, lr_model.predict(X_test_sc))),
        "recall": float(recall_score(y_test, lr_model.predict(X_test_sc))),
        "f1": float(f1_score(y_test, lr_model.predict(X_test_sc))),
        "auc": float(roc_auc_score(y_test, lr_model.predict_proba(X_test_sc)[:, 1]))
    },
    "Random Forest": {
        "precision": float(precision_score(y_test, rf_model.predict(X_test_sc))),
        "recall": float(recall_score(y_test, rf_model.predict(X_test_sc))),
        "f1": float(f1_score(y_test, rf_model.predict(X_test_sc))),
        "auc": float(roc_auc_score(y_test, rf_model.predict_proba(X_test_sc)[:, 1]))
    },
    "custom_threshold": custom_threshold,
    "custom_threshold_metrics": {
        "precision": float(precision_score(y_test, custom_preds)),
        "recall": float(recall_score(y_test, custom_preds)),
        "f1": float(f1_score(y_test, custom_preds))
    }
}
with open(f"{out_dir}/metrics.json", "w") as f:
    json.dump(metrics, f, indent=2)

fpr, tpr, _ = roc_curve(y_test, proba)
roc_points = [{"fpr": f, "tpr": t} for f, t in zip(fpr, tpr)]
with open(f"{out_dir}/roc_points.json", "w") as f:
    json.dump(roc_points, f)

cm_custom = confusion_matrix(y_test, custom_preds)
with open(f"{out_dir}/confusion_matrix.json", "w") as f:
    json.dump(cm_custom.tolist(), f)

with open(f"{out_dir}/feature_importance.json", "w") as f:
    json.dump(imp_sorted.to_dict(), f, indent=2)

with open(f"{out_dir}/churn_by_plan.json", "w") as f:
    json.dump(churn_by_plan.to_dict(), f, indent=2)

churn_by_region = df.groupby('region')['churned'].mean().sort_values()
with open(f"{out_dir}/churn_by_region.json", "w") as f:
    json.dump(churn_by_region.to_dict(), f, indent=2)

summary = {
    "overall_churn_rate": float(df['churned'].mean()),
    "n_customers": len(df)
}
with open(f"{out_dir}/summary.json", "w") as f:
    json.dump(summary, f, indent=2)

model_data = {
    "coefficients": lr_model.coef_[0].tolist(),
    "intercept": float(lr_model.intercept_[0]),
    "scaler_mean": scaler.mean_.tolist(),
    "scaler_scale": scaler.scale_.tolist(),
    "features": features
}
with open(f"{out_dir}/model.json", "w") as f:
    json.dump(model_data, f, indent=2)

df_scored = df_clean.copy()
X_all = scaler.transform(df_clean[features])
df_scored['churn_proba'] = rf_model.predict_proba(X_all)[:, 1]
df_scored['risk_band'] = pd.cut(df_scored['churn_proba'], bins=[-1, 0.3, 0.7, 1.1], labels=['low', 'medium', 'high'])
df_scored.to_csv(f"{out_dir}/scored_customers.csv", index=False)

print(f"\nArtifacts exported to {out_dir}")

print("\nAnalysis complete.")
