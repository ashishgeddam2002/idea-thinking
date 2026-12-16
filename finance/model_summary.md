# Financial model summary (24 months)

**All figures are ESTIMATES or ASSUMPTIONS, not measurements.** There are no customers, pilots or revenue yet. Own money is ₹0. Source for each input: [`finance/model.xlsx`](model.xlsx), sheets *Inputs* and *Assumptions* (which cite `docs/` or say "assumption"). Rebuild with `finance/recalc.sh`. M1 = Dec 2026, M24 = Nov 2028. Before GST.

## Break-even month (ESTIMATE)

The test is: first month from which monthly *subscription* revenue stays at or above the cost base until M24. Grants and one-off custom builds are not counted.

| Cost base | Conservative | Base | Upside |
|---|---|---|---|
| **Running costs + founder stipend, no hires (headline)** | not within 24 months | M23 (Oct 2028) | M16 (Mar 2028) |
| Running costs only (no stipend, no hires) | not within 24 months | M15 (Feb 2028) | M12 (Nov 2027) |
| All costs incl. engineer and ops hire | not within 24 months | not within 24 months | M24 (Nov 2028) |

## Key outputs (ESTIMATE)

| | Conservative | Base | Upside |
|---|---|---|---|
| First month with subscription revenue | M10 | M5 | M4 |
| Active ambulances, M12 | 2 | 12 | 22 |
| Active ambulances, M18 | 6 | 39 | 69 |
| Active ambulances, M24 | 9 | 61 | 112 |
| Subscription revenue in M24 (per month) | ₹6,049 | ₹77,503 | ₹181,962 |
| Revenue M1-M12 | ₹0.02 lakh | ₹0.90 lakh | ₹2.19 lakh |
| Revenue M13-M24 | ₹0.42 lakh | ₹5.56 lakh | ₹12.70 lakh |
| Costs M1-M12 | ₹0.88 lakh | ₹2.64 lakh | ₹4.25 lakh |
| Costs M13-M24 | ₹5.37 lakh | ₹10.32 lakh | ₹17.91 lakh |
| Peak funding need without grants | ₹5.81 lakh | ₹6.51 lakh | ₹7.30 lakh |
| Grants assumed | ₹5.00 lakh | ₹10.00 lakh | ₹20.00 lakh |
| Lowest cash balance incl. grants | ₹-1.74 lakh | ₹0.00 lakh | ₹0.00 lakh |
| First month cash goes negative | M7 | never | never |
| Gross margin at M24 | 77% | 90% | 93% |

A negative lowest balance means the assumed grants are too small or too late to cover the assumed spending: spending would have to be cut or delayed.

## Scenario inputs that differ (ESTIMATE / ASSUMPTION)

| Input | Conservative | Base | Upside | Label |
|---|---|---|---|---|
| List price per ambulance per month | 1,000 | 1,500 | 2,000 | ESTIMATE |
| Free trial length | 3 | 1 | 1 | ESTIMATE |
| Ambulances per operator | 5 | 10 | 12 | ESTIMATE |
| First month an operator signs (enters the free trial) | 7 | 4 | 3 | ASSUMPTION |
| Operators signed per month, phase 1 (expected value; fractions allowed) | 0.08 | 0.15 | 0.2 | ASSUMPTION |
| Operators signed per month, phase 2 | 0.15 | 0.5 | 0.7 | ASSUMPTION |
| Monthly churn of operators | 4.0% | 2.5% | 1.5% | ASSUMPTION |
| Founder stipend per month, first year of the grant | 25,000 | 25,000 | 25,000 | ESTIMATE |
| NIDHI-PRAYAS total grant | 500,000 | 1,000,000 | 1,000,000 | ESTIMATE |
| PRAYAS first tranche in month | 12 | 8 | 6 | ESTIMATE |

## Reconciliation with the business plan

[`docs/business_plan.md` §10](../docs/business_plan.md#10-financial-model-three-scenarios-all-estimates) is a top-down plan (ambulances at end of Y1 / Y2 / Y3: 10/40/100, 30/150/400, 60/400/1,200). This model is bottom-up, has a free trial and a founding-price discount, so early revenue is lower than a list-price calculation. At M18 (about the end of the plan's year 1) it shows 6 / 39 / 69 ambulances against the plan's 10 / 30 / 60. The plan's Y3 revenue is outside this 24-month horizon. Neither is measured.

## The three weakest assumptions (OPINION)

1. **Operators will pay ₹1,000-2,000 per ambulance per month at all.** Untested: no interviews done, no price test, and GPS trackers or WhatsApp may be "good enough" ([business_plan.md §9 risk 1](../docs/business_plan.md#9-risks-and-mitigations)). Every revenue line depends on it. Replace it with the first interview prices and the first invoice (gate G3, week 12).
2. **The pace of signing operators from a standing start.** The founder has no operator contacts and no sales experience ([questions_for_founder.md](../docs/questions_for_founder.md)). The model uses 0.15 operators a month in the Base case, which is a guess; the funnel in [execution_plan.md §2.1](../docs/execution_plan.md) (40 contacts → 1 payer) is also a guess. Churn (2.5% a month, Base) is a placeholder with no data behind it.
3. **Grant size and timing.** Base assumes ₹10 lakh from NIDHI-PRAYAS with a first tranche in M8. Which PRAYAS version is open, whether a solo student qualifies, whether a founder stipend is an allowed cost, and what CBIT's cell offers are all unverified ([business_plan.md §12](../docs/business_plan.md#12-funding-ask)). The stipend, the pilot costs and incorporation are all modelled as grant-gated, so a late or smaller grant moves everything.

Also worth knowing: the hire dates for the engineer and ops hire are set by month, not triggered by revenue, so the 'all costs' break-even is a statement about those dates.

## Not modelled

GST, income tax, interest, inflation, salary or cloud price checks, and the research paper's costs beyond the pilot line. Founder time (other than the stipend) is not a cash cost. Not financial advice.
