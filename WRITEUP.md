# Churn Prediction Pipeline – Explanation

## 1. Issues Identified and Fixed

While reviewing the provided churn prediction code, I found and corrected three issues:

### Issue 1: Incorrect Sorting in Churn Analysis

The churn rates for different subscription plans were being sorted incorrectly. Only the values were sorted, while the corresponding plan names remained in their original positions. This caused the chart labels and values to become mismatched.

**Solution:** I sorted the entire pandas Series using `sort_values()`, ensuring that both subscription plans and their churn rates remained correctly aligned.

### Issue 2: Wrong Input Used for AUC Calculation

The ROC-AUC metric was calculated using binary class predictions (0 or 1) instead of prediction probabilities. Since AUC measures how well a model ranks positive and negative cases, using hard predictions significantly reduces its usefulness.

**Solution:** I replaced the class predictions with probability scores when calculating ROC-AUC.

### Issue 3: Feature Importance Plot Not Sorted

Although feature importances were sorted and stored in a new variable, the visualization was still plotting the original unsorted values. As a result, the chart did not display features in order of importance.

**Solution:** I updated the plotting code to use the sorted feature importance data.

---

## 2. Handling Class Imbalance

The dataset showed some imbalance in customer churn behavior and subscription plan distribution. To prevent the model from favoring the majority class, I used the `class_weight='balanced'` option in both Logistic Regression and Random Forest models.

This automatically gives more importance to underrepresented classes during training and helps the model identify churners more effectively.

---

## 3. Why Recall and ROC-AUC Matter

For a churn prediction problem, **Recall** is one of the most important metrics.

A false negative means we fail to identify a customer who is about to leave, resulting in lost revenue and customer lifetime value. In contrast, a false positive simply means we may send a retention offer to a customer who would have stayed anyway, which is usually less costly.

I also used **ROC-AUC** because it evaluates how well the model separates churners from non-churners across different decision thresholds. A higher AUC indicates stronger overall predictive performance.

---

## 4. Choosing a Custom Decision Threshold

Most machine learning models use a default threshold of 0.5 to classify customers as churners or non-churners.

However, from a business perspective, missing a potential churner is often more expensive than contacting a customer unnecessarily. To increase the number of at-risk customers identified, I lowered the threshold to **0.4**.

This improves Recall and allows the business to intervene earlier, even though it may slightly reduce Precision.

---

## 5. Feature Engineering

I created a new feature called **support_ticket_rate**.

Instead of looking only at the total number of support tickets, this feature measures how frequently a customer raises tickets relative to their account age.

Customers who generate many support requests within a short period may be experiencing frustration with the product, making them more likely to churn. This feature helps the model capture that behavior more effectively.

---

## 6. Business Recommendations

Based on the model outputs and feature importance analysis, I would recommend the following actions:

### Improve User Engagement

Customers with low engagement levels and long periods of inactivity are more likely to churn.

**Recommendation:** Launch automated re-engagement campaigns for users who have not logged in for more than two weeks.

### Reduce Support Friction

A high number of support tickets is strongly associated with churn.

**Recommendation:** Identify customers with multiple unresolved support requests and provide proactive assistance through customer success teams.

### Encourage Upgrades from Free Plans

Free-tier users tend to have the highest churn rates.

**Recommendation:** Offer targeted discounts or trial upgrades to encourage adoption of paid plans and increase long-term retention.

---

## 7. Measuring Business Impact

To evaluate whether the churn prediction system is delivering real value, I would track outcomes through controlled experiments.

### A/B Testing

Keep a small percentage of high-risk customers as a control group and apply retention campaigns only to the remaining users. Comparing churn rates between the two groups will show the actual impact of the intervention.

### Continuous Learning

Track whether customers who received retention actions ultimately stayed or churned. This information can be fed back into future model training, allowing the system to improve over time.

Overall, the goal is not only to predict churn accurately but also to use those predictions to drive measurable improvements in customer retention and revenue.
