"""Write finance/model_summary.md from the recalculated finance/model.xlsx (values only)."""
import openpyxl, datetime
wb = openpyxl.load_workbook("finance/model.xlsx", data_only=True)
S = wb["Summary"]
rows = {S.cell(r, 1).value.strip(): [S.cell(r, c).value for c in (2, 3, 4)] for r in range(5, 28) if S.cell(r, 1).value}
def get(prefix):
    for k, v in rows.items():
        if k.startswith(prefix): return v
    raise KeyError(prefix)
def lakh(x): return f"₹{x/1e5:,.2f} lakh"
def mon(m, d):
    return "not within 24 months" if isinstance(m, str) else f"M{m} ({d:%b %Y})"
vals = {}
for r in range(5, 28):
    vals[r] = [S.cell(r, c).value for c in (1, 2, 3, 4)]
def row(label_start, n=0):
    hits = [v for v in vals.values() if v[0] and v[0].strip().startswith(label_start)]
    return hits[n][1:]
cal = [v[1:] for v in vals.values() if v[0] and v[0].strip() == "calendar month"]
names = ["Conservative", "Base", "Upside"]
out = []
w = out.append
w("# Financial model summary (24 months)\n")
w("**All figures are ESTIMATES or ASSUMPTIONS, not measurements.** There are no customers, pilots or revenue yet. Own money is ₹0. Source for each input: [`finance/model.xlsx`](model.xlsx), sheets *Inputs* and *Assumptions* (which cite `docs/` or say \"assumption\"). Rebuild with `finance/recalc.sh`. M1 = Dec 2026, M24 = Nov 2028. Before GST.\n")
w("## Break-even month (ESTIMATE)\n")
w("The test is: first month from which monthly *subscription* revenue stays at or above the cost base until M24. Grants and one-off custom builds are not counted.\n")
w("| Cost base | " + " | ".join(names) + " |\n|---|---|---|---|")
for lab, i, c in [("**Running costs + founder stipend, no hires (headline)**", 0, 0), ("Running costs only (no stipend, no hires)", 4, 2), ("All costs incl. engineer and ops hire", 2, 1)]:
    m = row("BREAK-EVEN" if i == 0 else ("Break-even on running" if i == 4 else "Break-even incl. hires"))
    d = cal[c]
    w(f"| {lab} | " + " | ".join(mon(m[j], d[j]) for j in range(3)) + " |")
w("")
w("## Key outputs (ESTIMATE)\n")
w("| | Conservative | Base | Upside |\n|---|---|---|---|")
def line(label, key, f):
    v = row(key)
    w(f"| {label} | " + " | ".join(f(x) for x in v) + " |")
line("First month with subscription revenue", "First month with", lambda x: f"M{x}")
line("Active ambulances, M12", "Active ambulances M12", lambda x: f"{x:.0f}")
line("Active ambulances, M18", "Active ambulances M18", lambda x: f"{x:.0f}")
line("Active ambulances, M24", "Active ambulances M24", lambda x: f"{x:.0f}")
line("Subscription revenue in M24 (per month)", "Subscription revenue M24", lambda x: f"₹{x:,.0f}")
line("Revenue M1-M12", "Revenue M1-M12", lambda x: lakh(x))
line("Revenue M13-M24", "Revenue M13-M24", lambda x: lakh(x))
line("Costs M1-M12", "Costs M1-M12", lambda x: lakh(x))
line("Costs M13-M24", "Costs M13-M24", lambda x: lakh(x))
line("Peak funding need without grants", "Peak funding need", lambda x: lakh(x))
line("Grants assumed", "Grants assumed", lambda x: lakh(x))
line("Lowest cash balance incl. grants", "Lowest cash balance", lambda x: lakh(x))
line("First month cash goes negative", "First month cash", lambda x: x if isinstance(x, str) else f"M{x}")
line("Gross margin at M24", "Gross margin at M24", lambda x: f"{x:.0%}")
w("")
w("A negative lowest balance means the assumed grants are too small or too late to cover the assumed spending: spending would have to be cut or delayed.\n")
w("## Scenario inputs that differ (ESTIMATE / ASSUMPTION)\n")
I = wb["Inputs"]
want = ["List price per ambulance per month", "Free trial length", "Ambulances per operator", "First month an operator signs", "Operators signed per month, phase 1", "Operators signed per month, phase 2", "Monthly churn", "NIDHI-PRAYAS total grant", "PRAYAS first tranche", "Founder stipend per month, first"]
w("| Input | Conservative | Base | Upside | Label |\n|---|---|---|---|---|")
for r in range(7, 80):
    a = I.cell(r, 1).value
    if a and any(a.startswith(x) for x in want):
        vv = [I.cell(r, c).value for c in (4, 5, 6)]
        fm = (lambda x: f"{x:.1%}") if I.cell(r, 2).value and I.cell(r, 2).value.startswith("%") else (lambda x: f"{x:,.2f}".rstrip("0").rstrip(".") if isinstance(x, float) else f"{x:,}")
        w(f"| {a} | " + " | ".join(fm(x) for x in vv) + f" | {I.cell(r, 7).value} |")
w("")
w("## Reconciliation with the business plan\n")
w("[`docs/business_plan.md` §10](../docs/business_plan.md#10-financial-model-three-scenarios-all-estimates) is a top-down plan (ambulances at end of Y1 / Y2 / Y3: 10/40/100, 30/150/400, 60/400/1,200). This model is bottom-up, has a free trial and a founding-price discount, so early revenue is lower than a list-price calculation. At M18 (about the end of the plan's year 1) it shows "
  + " / ".join(f"{x:.0f}" for x in row("Active ambulances M18")) + " ambulances against the plan's 10 / 30 / 60. The plan's Y3 revenue is outside this 24-month horizon. Neither is measured.\n")
w("## The three weakest assumptions (OPINION)\n")
w("1. **Operators will pay ₹1,000-2,000 per ambulance per month at all.** Untested: no interviews done, no price test, and GPS trackers or WhatsApp may be \"good enough\" ([business_plan.md §9 risk 1](../docs/business_plan.md#9-risks-and-mitigations)). Every revenue line depends on it. Replace it with the first interview prices and the first invoice (gate G3, week 12).")
w("2. **The pace of signing operators from a standing start.** The founder has no operator contacts and no sales experience ([questions_for_founder.md](../docs/questions_for_founder.md)). The model uses 0.15 operators a month in the Base case, which is a guess; the funnel in [execution_plan.md §2.1](../docs/execution_plan.md) (40 contacts → 1 payer) is also a guess. Churn (2.5% a month, Base) is a placeholder with no data behind it.")
w("3. **Grant size and timing.** Base assumes ₹10 lakh from NIDHI-PRAYAS with a first tranche in M8. Which PRAYAS version is open, whether a solo student qualifies, whether a founder stipend is an allowed cost, and what CBIT's cell offers are all unverified ([business_plan.md §12](../docs/business_plan.md#12-funding-ask)). The stipend, the pilot costs and incorporation are all modelled as grant-gated, so a late or smaller grant moves everything.")
w("")
w("Also worth knowing: the hire dates for the engineer and ops hire are set by month, not triggered by revenue, so the 'all costs' break-even is a statement about those dates.\n")
w("## Not modelled\n")
w("GST, income tax, interest, inflation, salary or cloud price checks, and the research paper's costs beyond the pilot line. Founder time (other than the stipend) is not a cash cost. Not financial advice.")
open("finance/model_summary.md", "w").write("\n".join(out) + "\n")
print("\n".join(out))
