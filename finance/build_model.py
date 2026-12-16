"""Build finance/model.xlsx with live formulas (openpyxl).

All numbers are ESTIMATES or ASSUMPTIONS; sources are in docs/. Run:
    python3 finance/build_model.py
Then recalculate with LibreOffice (see finance/README.md).
"""
import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule

N = 24  # months
FIRST, LAST = 3, 3 + N - 1  # month columns C..Z
FC, LC = L(FIRST), L(LAST)

NAVY = "12263F"
hdr_fill = PatternFill("solid", fgColor=NAVY)
sec_fill = PatternFill("solid", fgColor="DCE6F2")
inp_fill = PatternFill("solid", fgColor="FFF8DC")
sel_fill = PatternFill("solid", fgColor="FFE699")
white_b = Font(bold=True, color="FFFFFF")
blue = Font(color="0000FF")
bold = Font(bold=True)
thin = Side(style="thin", color="BBBBBB")
box = Border(left=thin, right=thin, top=thin, bottom=thin)

# ---------------------------------------------------------------- inputs
# key, label, unit, cons, base, up, tag, source
# {key} inside a formula string is replaced by the same-column cell of that key.
D = "docs/"
INPUTS = [
    ("SEC", "Pricing"),
    ("list_price", "List price per ambulance per month", "INR", 1000, 1500, 2000, "ESTIMATE",
     D + "business_plan.md §5 (₹1,500; range ₹1,000-2,000; untested with any buyer). Conservative/Upside = ends of the range."),
    ("found_price", "Founding price per ambulance per month (first paid months)", "INR", 800, 1000, 1000, "ESTIMATE",
     D + "execution_plan.md §4.1 (₹1,000 for first 3 paid months, first 5 customers). Conservative ₹800 is an assumption (buyer pushes back)."),
    ("free_months", "Free trial length", "months", 3, 1, 1, "ESTIMATE",
     D + "execution_plan.md §2 (30 days free). Conservative uses the 90-day pilot in " + D + "business_plan.md §5 / pitch_outline.md."),
    ("found_months", "Founding-price period after the trial", "months", 3, 3, 3, "ESTIMATE",
     D + "execution_plan.md §4.1 (first 3 paid months)."),
    ("min_op", "Minimum charge per operator per month after the founding period", "INR", 5000, 5000, 5000, "ESTIMATE",
     D + "business_plan.md §5; execution_plan.md §4.1."),
    ("SEC", "Customers and growth (the weakest block: no interviews yet, no operator contacts)"),
    ("amb_per_op", "Ambulances per operator", "count", 5, 10, 12, "ESTIMATE",
     D + "execution_plan.md §2.3 (Low 5; Base 8-10; High 10-15); business_plan.md §6 (typical first customer 10), §10 (10-20)."),
    ("first_sign", "First month an operator signs (enters the free trial)", "month #", 7, 4, 3, "ASSUMPTION",
     D + "execution_plan.md §2.3 (Low first payer M7; Base M4; High M3). M1 = Dec 2026. Cold outreach only (" + D + "questions_for_founder.md Q1)."),
    ("rate1", "Operators signed per month, phase 1 (expected value; fractions allowed)", "ops/month", 0.08, 0.15, 0.20, "ASSUMPTION",
     "Assumption, calibrated roughly to " + D + "business_plan.md §10 end-of-year ambulance counts (10 / 30 / 60 at end of Y1) and execution_plan.md §2.3. No data."),
    ("ramp_month", "Month phase 2 starts (after a reference customer exists)", "month #", 13, 13, 13, "ASSUMPTION",
     "Assumption: a signed pilot report is a reference (" + D + "business_plan.md §7.1 step 6)."),
    ("rate2", "Operators signed per month, phase 2", "ops/month", 0.15, 0.50, 0.70, "ASSUMPTION",
     "Assumption, calibrated roughly to " + D + "business_plan.md §10 (Y2 end 40 / 150 / 400 ambulances). No data."),
    ("churn", "Monthly churn of operators", "% / month", 0.04, 0.025, 0.015, "ASSUMPTION",
     D + "business_plan.md §6 says churn is unknown `[to fill]`. Values are placeholders (4% ≈ 39% a year; 1.5% ≈ 17% a year)."),
    ("cb1_amt", "Custom build 1: amount", "INR", 0, 30000, 20000, "ESTIMATE",
     D + "execution_plan.md §2 stream 2 (₹25,000-75,000) and §2.3 (Base ₹30,000 in M4; High ₹20,000 in M2)."),
    ("cb1_m", "Custom build 1: month", "month #", 4, 4, 2, "ASSUMPTION", D + "execution_plan.md §2.3."),
    ("cb2_amt", "Custom build 2: amount", "INR", 0, 0, 50000, "ESTIMATE", D + "execution_plan.md §2.3 (High ₹50,000 in M4)."),
    ("cb2_m", "Custom build 2: month", "month #", 4, 4, 4, "ASSUMPTION", D + "execution_plan.md §2.3."),
    ("SEC", "Running costs (cash)"),
    ("cloud_amb", "Cloud cost per active ambulance per month", "INR", 150, 100, 75, "ESTIMATE",
     D + "business_plan.md §6 (₹50-150) and §10 (₹100). Cloud prices were not checked."),
    ("host_fixed", "Fixed hosting / tools per month once free tiers run out", "INR", 0, 2000, 6000, "ESTIMATE",
     D + "execution_plan.md §2.3 (Low: free tiers only; Base ₹2,000 from M7; High ₹6,000 from M7)."),
    ("host_start", "Fixed hosting starts in month", "month #", 7, 7, 7, "ESTIMATE", D + "execution_plan.md §2.3."),
    ("phone_cost", "Crew phone bought per NEW ambulance (0 if the operator supplies it)", "INR", 7500, 0, 0, "ESTIMATE",
     D + "business_plan.md §6 (a ₹7,500 phone if we must supply one). Conservative assumes operators refuse to supply phones."),
    ("pay_pct", "Payment collection and bank fees, % of revenue", "% of revenue", 0.02, 0.02, 0.02, "ESTIMATE",
     D + "business_plan.md §6 (₹0-30 per ambulance on ₹1,500 = up to 2%)."),
    ("misc", "Travel, phone data, tools, misc per month", "INR", 500, 1000, 2000, "ESTIMATE",
     D + "execution_plan.md §2.3 (Base ₹1,000 a month from M4; High ₹2,000 from M3). Conservative ₹500 is an assumption."),
    ("misc_start", "Misc costs start in month", "month #", 7, 4, 3, "ESTIMATE", D + "execution_plan.md §2.3."),
    ("pilot_cost", "Pilot and research costs per month (study participants, borrowed-phone gaps, crew stipends)", "INR", 5000, 8000, 10000, "ESTIMATE",
     D + "project_plan.md §8 (study payments, crew stipends need a grant); business_plan.md §10 (pilot costs ₹1.2 lakh in year 1), mvp_architecture.md §5 (₹1-1.5 lakh direct costs). Monthly split is an assumption."),
    ("pilot_start", "Pilot costs start in month (= first grant tranche)", "month #", "={prayas_m1}", "={prayas_m1}", "={prayas_m1}", "ASSUMPTION", D + "project_plan.md §8: these costs are grant-gated (own money is Rs 0)."),
    ("pilot_months", "Pilot costs last (months)", "months", 12, 12, 12, "ASSUMPTION", "Assumption."),
    ("inc_month", "Company incorporated in month", "month #", "={prayas_m1}", "={prayas_m1}", "={prayas_m1}", "ASSUMPTION",
     D + "project_plan.md §8 (incorporation fees probably impossible without a grant or CBIT help); execution_plan.md §6 item 2 (after first paying customer). Modelled at the first grant."),
    ("inc_cost", "Incorporation, registration and first legal advice (one-off)", "INR", 30000, 30000, 40000, "ASSUMPTION",
     D + "project_plan.md §1 says fees need a source `[to fill quote]`. Placeholder anchored to business_plan.md §10 (company, legal, CA, insurance ₹1.0 lakh in Y1)."),
    ("legal_month", "Legal, CA, insurance per month after incorporation", "INR", 6000, 8000, 10000, "ASSUMPTION",
     D + "business_plan.md §10 (₹1.5 lakh in Y2 base ≈ ₹12,500/month at scale). Professional-indemnity quote is `[to fill]`."),
    ("SEC", "People (founder and hires)"),
    ("stip1", "Founder stipend per month, first year of the grant", "INR", 25000, 25000, 25000, "ESTIMATE",
     D + "business_plan.md §10 assumption 4 (₹25,000 in year 1 from a grant). Paid only when a grant arrives."),
    ("stip_start", "Stipend starts in month (= first grant tranche)", "month #", "={prayas_m1}", "={prayas_m1}", "={prayas_m1}", "ASSUMPTION",
     D + "questions_for_founder.md Q5: own money ₹0, so no stipend before a grant."),
    ("stip2", "Founder stipend per month, after 12 months", "INR", 50000, 50000, 50000, "ESTIMATE", D + "business_plan.md §10 assumption 4 (₹50,000 from year 2)."),
    ("stip_step", "Stipend steps up in month", "month #", "={stip_start}+12", "={stip_start}+12", "={stip_start}+12", "ASSUMPTION", "Assumption: 12 months after the stipend starts."),
    ("eng_cost", "Engineer salary per month", "INR", 60000, 60000, 60000, "ESTIMATE", D + "business_plan.md §10 assumption 6 (Hyderabad rate, not checked)."),
    ("eng_start", "Engineer hired in month (999 = never)", "month #", 999, 19, 13, "ASSUMPTION",
     D + "business_plan.md §10 cost build (Base: 1 engineer from year 2 start, M19 here since year 1 starts M7)."),
    ("ops_cost", "Operations / sales hire per month", "INR", 40000, 40000, 40000, "ESTIMATE", D + "business_plan.md §10 assumption 6 (not checked)."),
    ("ops_start", "Ops/sales hired in month (999 = never)", "month #", 999, 31, 19, "ASSUMPTION", D + "business_plan.md §10 cost build (Base: ops hire in year 3)."),
    ("SEC", "Grants and funding (timing and size are not in our control)"),
    ("open_cash", "Opening cash (own money)", "INR", 0, 0, 0, "FACT (founder-stated)", D + "questions_for_founder.md Q5: none, except the Claude Pro plan."),
    ("cbit_amt", "CBIT startup cell grant", "INR", 0, 0, 0, "UNKNOWN [to confirm]",
     D + "questions_for_founder.md §2 rank 1: what CBIT offers is not verified. Kept at ₹0 until known."),
    ("cbit_m", "CBIT grant month", "month #", 1, 1, 1, "UNKNOWN [to confirm]", "Placeholder."),
    ("prayas_tot", "NIDHI-PRAYAS total grant", "INR", 500000, 1000000, 1000000, "ESTIMATE",
     D + "business_plan.md §12 (up to ₹10 lakh in PRAYAS 1.0; DST newer pages mention ₹20 lakh; which version is open is UNVERIFIED). Conservative = half awarded."),
    ("prayas_m1", "PRAYAS first tranche in month", "month #", 12, 8, 6, "ESTIMATE",
     D + "execution_plan.md §2.3 (Base M8, High M6 'if approved'; UNVERIFIED). Conservative M12 = assumption."),
    ("prayas_gap", "Months between tranches", "months", 6, 6, 6, "ASSUMPTION", "Assumption; the scheme's tranche rules were not checked."),
    ("prayas_p1", "Tranche 1 share", "%", 0.30, 0.30, 0.30, "ASSUMPTION", D + "execution_plan.md §2.3 (₹3 lakh first tranche of ₹10 lakh)."),
    ("prayas_p2", "Tranche 2 share", "%", 0.40, 0.40, 0.40, "ASSUMPTION", "Assumption."),
    ("prayas_p3", "Tranche 3 share", "%", 0.30, 0.30, 0.30, "ASSUMPTION", "Assumption (shares must add to 100%)."),
    ("sisfs_amt", "Startup India Seed Fund grant", "INR", 0, 0, 1000000, "ASSUMPTION",
     D + "business_plan.md §12 (up to ₹20 lakh; needs a company, DPIIT recognition and a pilot; not eligible yet). Only Upside assumes it, at half the cap."),
    ("sisfs_m", "SISFS grant month", "month #", 99, 99, 15, "ASSUMPTION", "Assumption; 99 = not received."),
]


def build():
    wb = Workbook()
    wb.remove(wb.active)

    # ------------------------------------------------------------ README
    ws = wb.create_sheet("README")
    ws.column_dimensions["A"].width = 120
    lines = [
        ("Ambulance operations software: 24-month financial model", Font(bold=True, size=16)),
        ("Status: draft for the founder, built Dec 2026. EVERY NUMBER IS AN ESTIMATE OR AN ASSUMPTION. There are no customers, pilots or revenue yet.", bold),
        ("", None),
        ("How to use", bold),
        ("1. Go to the Inputs sheet. Pick a scenario in cell C3 (Conservative, Base, Upside). The 'Monthly' sheet follows that choice.", None),
        ("2. Change any yellow input (blue text). Each input has a label (ESTIMATE / ASSUMPTION / FACT / UNKNOWN) and a source in docs/ or 'assumption'.", None),
        ("3. 'Summary' shows all three scenarios side by side (they use their own Calc_* sheets, so they never depend on the selector).", None),
        ("4. 'Assumptions' lists every input with its source and a weakness rank (1 = weakest).", None),
        ("", None),
        ("Sheets: Inputs | Monthly (selected scenario) | Calc_Conservative | Calc_Base | Calc_Upside | Summary | Assumptions", None),
        ("", None),
        ("Timeline: M1 = Dec 2026 (the plan starts 30 Nov 2026), M24 = Nov 2028. Money in rupees (INR), before GST. 1 lakh = 100,000.", None),
        ("", None),
        ("Break-even definitions (all use subscription revenue only; one-off custom builds and grants are excluded)", bold),
        ("Test: the first month from which monthly subscription revenue stays at or above the chosen cost base through month 24.", None),
        ("C (headline). Running costs + founder stipend, no hires: the 'one founder who is paid' company.", None),
        ("A. All costs, including the engineer and the ops/sales hire at the months set on Inputs (hires are time-set, not revenue-triggered).", None),
        ("B. Running costs only (cloud, legal, pilot, misc, fees); no founder stipend, no hires.", None),
        ("'Not within 24 months' means the test never holds for good inside the horizon. That is a real and common result for a one-founder start-up.", None),
        ("", None),
        ("Limits of the model", bold),
        ("- Operators signed per month are expected values and can be fractions. A real operator is 0 or 1; reality is lumpier.", None),
        ("- No GST, income tax, interest or inflation. Salary and cloud prices were not checked.", None),
        ("- Founder time is not a cash cost except the stipend, which only a grant can pay (own money is Rs 0).", None),
        ("- Grants are shown as cash inflows and are never counted towards break-even.", None),
        ("- Pricing assumes the founding-price and minimum-charge rules in docs/execution_plan.md §4.1.", None),
        ("- Not tested against any real customer. Replace every placeholder with measured data after the first trial (gate G3, week 12).", None),
        ("- Nothing here is a novelty or patent claim. Not financial or legal advice.", None),
    ]
    for i, (t, f) in enumerate(lines, 1):
        c = ws.cell(i, 1, t)
        c.alignment = Alignment(wrap_text=True, vertical="top")
        if f:
            c.font = f

    # ------------------------------------------------------------ Inputs
    wi = wb.create_sheet("Inputs")
    wi["A1"] = "Inputs (all ESTIMATES or ASSUMPTIONS; blue = you can change)"
    wi["A1"].font = Font(bold=True, size=14)
    wi["A3"] = "Selected scenario  →"
    wi["A3"].font = bold
    wi["C3"] = "Base"
    wi["C3"].fill = sel_fill
    wi["C3"].font = Font(bold=True, color="0000FF")
    wi["C3"].border = box
    dv = DataValidation(type="list", formula1='"Conservative,Base,Upside"', allow_blank=False)
    wi.add_data_validation(dv)
    dv.add("C3")
    wi["A4"] = "Scenario number (1-3)"
    wi["C4"] = "=MATCH(C3,D6:F6,0)"
    wi["A5"] = "Model start (month 1)"
    wi["C5"] = "=DATE(2026,12,1)"
    wi["C5"].number_format = "mmm yyyy"
    wi["C5"].font = blue
    heads = ["Parameter", "Unit", "SELECTED", "Conservative", "Base", "Upside", "Label", "Source (docs/ path, or assumption)"]
    for j, h in enumerate(heads, 1):
        c = wi.cell(6, j, h)
        c.font = white_b
        c.fill = hdr_fill
        c.alignment = Alignment(wrap_text=True, vertical="center")
    for col, w in zip("ABCDEFGH", [62, 12, 14, 14, 14, 14, 22, 110]):
        wi.column_dimensions[col].width = w

    rowof = {}
    r = 7
    # first pass: rows
    for it in INPUTS:
        if it[0] == "SEC":
            r += 0
        else:
            pass
    r = 7
    layout = []
    for it in INPUTS:
        if it[0] == "SEC":
            layout.append((r, it))
            r += 1
        else:
            rowof[it[0]] = r
            layout.append((r, it))
            r += 1

    def resolve(v, col):
        if isinstance(v, str) and v.startswith("="):
            out = v
            for k, rr in rowof.items():
                out = out.replace("{" + k + "}", f"{col}{rr}")
            return out
        return v

    for rr, it in layout:
        if it[0] == "SEC":
            c = wi.cell(rr, 1, it[1])
            for j in range(1, 9):
                wi.cell(rr, j).fill = sec_fill
            c.font = bold
            continue
        key, label, unit, cons, base, up, tag, src = it
        wi.cell(rr, 1, label).alignment = Alignment(wrap_text=True, vertical="top")
        wi.cell(rr, 2, unit)
        wi.cell(rr, 3, f"=CHOOSE($C$4,D{rr},E{rr},F{rr})").font = bold
        for j, (col, v) in enumerate(zip("DEF", (cons, base, up))):
            c = wi.cell(rr, 4 + j, resolve(v, col))
            c.fill = inp_fill
            c.font = blue
            c.border = box
        wi.cell(rr, 7, tag)
        wi.cell(rr, 8, src).alignment = Alignment(wrap_text=True, vertical="top")
        pct = unit.startswith("%")
        for col in range(3, 7):
            wi.cell(rr, col).number_format = "0.0%" if pct else ("0.00" if unit == "ops/month" else "#,##0")
    wi.freeze_panes = "D7"
    # check of tranche shares
    chk_r = r + 1
    wi.cell(chk_r, 1, "Check: PRAYAS tranche shares add to 100% (1 = ok)").font = bold
    for col in "DEF":
        wi[f"{col}{chk_r}"] = f"=IF(ABS({col}{rowof['prayas_p1']}+{col}{rowof['prayas_p2']}+{col}{rowof['prayas_p3']}-1)<0.0001,1,0)"
    wi.cell(chk_r, 3, f"=CHOOSE($C$4,D{chk_r},E{chk_r},F{chk_r})")

    # --------------------------------------------------------- calc sheets
    def calc_sheet(name, col, title):
        ws = wb.create_sheet(name)
        I = lambda k: f"Inputs!${col}${rowof[k]}"
        ws["A1"] = title
        ws["A1"].font = Font(bold=True, size=14)
        ws["A2"] = f'="Scenario: "&IF("{col}"="C",Inputs!$C$3,Inputs!{col}$6)&"   (all values INR; ESTIMATES)"'
        ws.column_dimensions["A"].width = 58
        ws.column_dimensions["B"].width = 16
        for c in range(FIRST, LAST + 1):
            ws.column_dimensions[L(c)].width = 11
        R = {}
        row = [3]

        def put(key, label, fn, fmt="#,##0", total=None, b=False):
            rr = row[0]
            R[key] = rr
            ws.cell(rr, 1, label).font = Font(bold=b)
            for m in range(N):
                cl = L(FIRST + m)
                c = ws.cell(rr, FIRST + m, fn(cl, m))
                c.number_format = fmt
                if b:
                    c.font = bold
            if total == "sum":
                ws.cell(rr, 2, f"=SUM({FC}{rr}:{LC}{rr})").number_format = fmt
            elif total == "last":
                ws.cell(rr, 2, f"={LC}{rr}").number_format = fmt
            row[0] += 1
            return rr

        def sec(text):
            rr = row[0]
            ws.cell(rr, 1, text).font = bold
            for j in range(1, LAST + 1):
                ws.cell(rr, j).fill = sec_fill
            row[0] += 1

        ws.cell(3, 2, "Total / M24").font = bold
        put("m", "Month number", lambda cl, m: m + 1, "0")
        put("d", "Calendar month", lambda cl, m: f"=EDATE(Inputs!$C$5,{cl}$3-1)", "mmm-yy")
        mr = R["m"]
        rngm = f"${FC}${mr}:${LC}${mr}"
        sec("Customers (expected values)")
        put("sign", "Operators signed this month", lambda cl, m:
            f"=IF({cl}${mr}<{I('first_sign')},0,IF({cl}${mr}<{I('ramp_month')},{I('rate1')},{I('rate2')}))", "0.00", "sum")
        sr = R["sign"]
        rngs = f"${FC}${sr}:${LC}${sr}"

        def cohort(cond):
            return lambda cl, m: (
                f"=SUMPRODUCT({rngs}*(({cl}${mr}-{rngm})>=0)*((1-{I('churn')})^({cl}${mr}-{rngm}))*{cond(cl)})")
        age = lambda cl: f"({cl}${mr}-{rngm})"
        put("ops_all", "Active operators (all)", cohort(lambda cl: "1"), "0.00", "last")
        put("ops_free", "  of which in free trial", cohort(lambda cl: f"({age(cl)}<{I('free_months')})"), "0.00", "last")
        put("ops_found", "  of which at founding price", cohort(lambda cl:
            f"({age(cl)}>={I('free_months')})*({age(cl)}<{I('free_months')}+{I('found_months')})"), "0.00", "last")
        put("ops_list", "  of which at list price", cohort(lambda cl: f"({age(cl)}>={I('free_months')}+{I('found_months')})"), "0.00", "last")
        put("amb", "Active ambulances", lambda cl, m: f"={cl}{R['ops_all']}*{I('amb_per_op')}", "0.0", "last", True)
        put("amb_pay", "Paying ambulances", lambda cl, m: f"=({cl}{R['ops_found']}+{cl}{R['ops_list']})*{I('amb_per_op')}", "0.0", "last")
        put("amb_new", "New ambulances onboarded this month", lambda cl, m: f"={cl}{R['sign']}*{I('amb_per_op')}", "0.0", "sum")
        sec("Revenue (INR, before GST)")
        put("rev_found", "Founding-price subscriptions", lambda cl, m: f"={cl}{R['ops_found']}*{I('amb_per_op')}*{I('found_price')}", "#,##0", "sum")
        put("rev_list", "List-price subscriptions (with per-operator minimum)", lambda cl, m:
            f"={cl}{R['ops_list']}*MAX({I('amb_per_op')}*{I('list_price')},{I('min_op')})", "#,##0", "sum")
        put("rev_sub", "Subscription revenue (MRR)", lambda cl, m: f"={cl}{R['rev_found']}+{cl}{R['rev_list']}", "#,##0", "sum", True)
        put("rev_cb", "Custom builds (one-off)", lambda cl, m:
            f"=IF({cl}${mr}={I('cb1_m')},{I('cb1_amt')},0)+IF({cl}${mr}={I('cb2_m')},{I('cb2_amt')},0)", "#,##0", "sum")
        put("rev", "Total revenue", lambda cl, m: f"={cl}{R['rev_sub']}+{cl}{R['rev_cb']}", "#,##0", "sum", True)
        sec("Running costs (INR)")
        put("c_cloud", "Cloud, per active ambulance", lambda cl, m: f"={cl}{R['amb']}*{I('cloud_amb')}", "#,##0", "sum")
        put("c_host", "Fixed hosting and tools", lambda cl, m: f"=IF({cl}${mr}>={I('host_start')},{I('host_fixed')},0)", "#,##0", "sum")
        put("c_phone", "Crew phones for new ambulances", lambda cl, m: f"={cl}{R['amb_new']}*{I('phone_cost')}", "#,##0", "sum")
        put("c_pay", "Payment and bank fees", lambda cl, m: f"={cl}{R['rev']}*{I('pay_pct')}", "#,##0", "sum")
        put("c_misc", "Travel, data, tools, misc", lambda cl, m: f"=IF({cl}${mr}>={I('misc_start')},{I('misc')},0)", "#,##0", "sum")
        put("c_inc", "Incorporation and first legal (one-off)", lambda cl, m: f"=IF({cl}${mr}={I('inc_month')},{I('inc_cost')},0)", "#,##0", "sum")
        put("c_legal", "Legal, CA, insurance (monthly)", lambda cl, m: f"=IF({cl}${mr}>={I('inc_month')},{I('legal_month')},0)", "#,##0", "sum")
        put("c_pilot", "Pilot and research costs", lambda cl, m:
            f"=IF(AND({cl}${mr}>={I('pilot_start')},{cl}${mr}<{I('pilot_start')}+{I('pilot_months')}),{I('pilot_cost')},0)", "#,##0", "sum")
        put("c_run", "Running costs subtotal", lambda cl, m: f"=SUM({cl}{R['c_cloud']}:{cl}{R['c_pilot']})", "#,##0", "sum", True)
        sec("People (INR)")
        put("c_stip", "Founder stipend (needs a grant)", lambda cl, m:
            f"=IF({cl}${mr}<{I('stip_start')},0,IF({cl}${mr}<{I('stip_step')},{I('stip1')},{I('stip2')}))", "#,##0", "sum")
        put("c_eng", "Engineer", lambda cl, m: f"=IF({cl}${mr}>={I('eng_start')},{I('eng_cost')},0)", "#,##0", "sum")
        put("c_ops", "Operations / sales hire", lambda cl, m: f"=IF({cl}${mr}>={I('ops_start')},{I('ops_cost')},0)", "#,##0", "sum")
        put("c_ppl", "People subtotal", lambda cl, m: f"=SUM({cl}{R['c_stip']}:{cl}{R['c_ops']})", "#,##0", "sum", True)
        put("cost", "TOTAL COSTS", lambda cl, m: f"={cl}{R['c_run']}+{cl}{R['c_ppl']}", "#,##0", "sum", True)
        sec("Result without grants")
        put("net", "Operating result (revenue - costs)", lambda cl, m: f"={cl}{R['rev']}-{cl}{R['cost']}", "#,##0;[Red]-#,##0", "sum", True)
        put("cum", "Cumulative operating result (no grants)", lambda cl, m:
            f"={cl}{R['net']}" if m == 0 else f"={L(FIRST+m-1)}{row[0]}+{cl}{R['net']}", "#,##0;[Red]-#,##0", "last")
        sec("Break-even tests (subscription revenue only)")
        put("okA", "A: subscription revenue >= ALL costs? (1/0)", lambda cl, m: f"=IF({cl}{R['rev_sub']}>={cl}{R['cost']},1,0)", "0")
        put("susA", "A: holds from this month to M24? (1/0)", lambda cl, m:
            (f"={cl}{R['okA']}" if m == N - 1 else f"=IF(AND({cl}{R['okA']}=1,{L(FIRST+m+1)}{row[0]}=1),1,0)"), "0")
        put("okB", "B: subscription revenue >= running costs only? (1/0)", lambda cl, m: f"=IF({cl}{R['rev_sub']}>={cl}{R['c_run']},1,0)", "0")
        put("susB", "B: holds from this month to M24? (1/0)", lambda cl, m:
            (f"={cl}{R['okB']}" if m == N - 1 else f"=IF(AND({cl}{R['okB']}=1,{L(FIRST+m+1)}{row[0]}=1),1,0)"), "0")
        put("okC", "C: subscription revenue >= running costs + founder stipend? (1/0)", lambda cl, m: f"=IF({cl}{R['rev_sub']}>={cl}{R['c_run']}+{cl}{R['c_stip']},1,0)", "0")
        put("susC", "C: holds from this month to M24? (1/0)", lambda cl, m:
            (f"={cl}{R['okC']}" if m == N - 1 else f"=IF(AND({cl}{R['okC']}=1,{L(FIRST+m+1)}{row[0]}=1),1,0)"), "0")
        sec("Grants and cash (INR)")
        put("g_cbit", "CBIT cell grant", lambda cl, m: f"=IF({cl}${mr}={I('cbit_m')},{I('cbit_amt')},0)", "#,##0", "sum")
        put("g_prayas", "NIDHI-PRAYAS tranches", lambda cl, m:
            f"={I('prayas_tot')}*(IF({cl}${mr}={I('prayas_m1')},{I('prayas_p1')},0)"
            f"+IF({cl}${mr}={I('prayas_m1')}+{I('prayas_gap')},{I('prayas_p2')},0)"
            f"+IF({cl}${mr}={I('prayas_m1')}+2*{I('prayas_gap')},{I('prayas_p3')},0))", "#,##0", "sum")
        put("g_sisfs", "Startup India Seed Fund", lambda cl, m: f"=IF({cl}${mr}={I('sisfs_m')},{I('sisfs_amt')},0)", "#,##0", "sum")
        put("grants", "Total grants received", lambda cl, m: f"={cl}{R['g_cbit']}+{cl}{R['g_prayas']}+{cl}{R['g_sisfs']}", "#,##0", "sum", True)
        put("cash", "Cash balance including grants (opening = own money)", lambda cl, m:
            (f"={I('open_cash')}+{cl}{R['net']}+{cl}{R['grants']}" if m == 0
             else f"={L(FIRST+m-1)}{row[0]}+{cl}{R['net']}+{cl}{R['grants']}"), "#,##0;[Red]-#,##0", "last", True)

        # KPI block
        row[0] += 1
        sec("Key outputs (ESTIMATES)")
        K = {}

        def kpi(key, label, formula, fmt="#,##0"):
            rr = row[0]
            K[key] = rr
            ws.cell(rr, 1, label)
            c = ws.cell(rr, 2, formula)
            c.number_format = fmt
            c.font = bold
            row[0] += 1

        rng = lambda k: f"${FC}${R[k]}:${LC}${R[k]}"
        y1 = lambda k: f"SUM({FC}{R[k]}:{L(FIRST+11)}{R[k]})"
        y2 = lambda k: f"SUM({L(FIRST+12)}{R[k]}:{LC}{R[k]})"
        kpi("beC", "BREAK-EVEN (headline): running costs + founder stipend, no hires, month #",
            f'=IFERROR(INDEX({rng("m")},MATCH(1,{rng("susC")},0)),"Not within 24 months")', "0")
        kpi("beC_d", "  calendar month",
            f'=IFERROR(INDEX({rng("d")},MATCH(1,{rng("susC")},0)),"n/a")', "mmm yyyy")
        kpi("beA", "Break-even, all costs incl. stipend and hires, month #",
            f'=IFERROR(INDEX({rng("m")},MATCH(1,{rng("susA")},0)),"Not within 24 months")', "0")
        kpi("beA_d", "  calendar month",
            f'=IFERROR(INDEX({rng("d")},MATCH(1,{rng("susA")},0)),"n/a")', "mmm yyyy")
        kpi("beB", "Break-even, running costs only (no stipend, no hires), month #",
            f'=IFERROR(INDEX({rng("m")},MATCH(1,{rng("susB")},0)),"Not within 24 months")', "0")
        kpi("beB_d", "  calendar month",
            f'=IFERROR(INDEX({rng("d")},MATCH(1,{rng("susB")},0)),"n/a")', "mmm yyyy")
        kpi("first_pay", "First month with subscription revenue > 0",
            f'=IFERROR(INDEX({rng("m")},MATCH(TRUE,INDEX({rng("rev_sub")}>0,0),0)),"none")', "0")
        kpi("peak", "Peak funding need without grants (lowest cumulative result), INR", f"=-MIN(0,MIN({rng('cum')}))")
        kpi("mincash", "Lowest cash balance including grants, INR", f"=MIN({rng('cash')})", "#,##0;[Red]-#,##0")
        kpi("runout", "First month cash balance is negative (grants not enough or too late)",
            f'=IFERROR(INDEX({rng("m")},MATCH(TRUE,INDEX({rng("cash")}<0,0),0)),"never")', "0")
        kpi("grants_tot", "Total grants assumed, INR", f"=B{R['grants']}")
        kpi("amb12", "Active ambulances, M12", f"={L(FIRST+11)}{R['amb']}", "0.0")
        kpi("amb18", "Active ambulances, M18 (compare plan 'end of year 1')", f"={L(FIRST+17)}{R['amb']}", "0.0")
        kpi("amb24", "Active ambulances, M24", f"={LC}{R['amb']}", "0.0")
        kpi("mrr12", "Subscription revenue in M12 (MRR), INR", f"={L(FIRST+11)}{R['rev_sub']}")
        kpi("mrr24", "Subscription revenue in M24 (MRR), INR", f"={LC}{R['rev_sub']}")
        kpi("rev_y1", "Total revenue M1-M12, INR", f"={y1('rev')}")
        kpi("rev_y2", "Total revenue M13-M24, INR", f"={y2('rev')}")
        kpi("cost_y1", "Total costs M1-M12, INR", f"={y1('cost')}")
        kpi("cost_y2", "Total costs M13-M24, INR", f"={y2('cost')}")
        kpi("margin", "Gross margin at M24 (subscription - cloud - fees) / subscription",
            f"=IF({LC}{R['rev_sub']}=0,0,({LC}{R['rev_sub']}-{LC}{R['c_cloud']}-{LC}{R['rev_sub']}*{I('pay_pct')})/{LC}{R['rev_sub']})", "0%")
        ws.freeze_panes = ws.cell(5, FIRST)
        # conditional format: negative cash red
        ws.conditional_formatting.add(f"{FC}{R['cash']}:{LC}{R['cash']}", CellIsRule(operator="lessThan", formula=["0"], font=Font(color="C00000")))
        return R, K

    R, K = calc_sheet("Monthly", "C", "Monthly projection: SELECTED scenario (change it on Inputs!C3)")
    RC, KC = calc_sheet("Calc_Conservative", "D", "Monthly projection: Conservative")
    RB, KB = calc_sheet("Calc_Base", "E", "Monthly projection: Base")
    RU, KU = calc_sheet("Calc_Upside", "F", "Monthly projection: Upside")

    # ------------------------------------------------------------ Summary
    sm = wb.create_sheet("Summary")
    sm["A1"] = "Summary: three scenarios side by side (ALL ESTIMATES)"
    sm["A1"].font = Font(bold=True, size=14)
    sm["A2"] = "Own money: INR 0. Grants are not counted towards break-even. 'Not within 24 months' is a legitimate result."
    for j, h in enumerate(["Output", "Conservative", "Base", "Upside", "Selected now"], 1):
        c = sm.cell(4, j, h)
        c.font = white_b
        c.fill = hdr_fill
    sm.column_dimensions["A"].width = 70
    for col in "BCDE":
        sm.column_dimensions[col].width = 20
    sheets = ["Calc_Conservative", "Calc_Base", "Calc_Upside", "Monthly"]
    items = [
        ("beC", "BREAK-EVEN (headline): subscription revenue covers running costs + founder stipend, no hires (month #)", "0"),
        ("beC_d", "  calendar month", "mmm yyyy"),
        ("beA", "Break-even incl. hires: all costs incl. stipend, engineer, ops hire (month #)", "0"),
        ("beA_d", "  calendar month", "mmm yyyy"),
        ("beB", "Break-even on running costs only: no stipend, no hires (month #)", "0"),
        ("beB_d", "  calendar month", "mmm yyyy"),
        ("first_pay", "First month with subscription revenue", "0"),
        ("peak", "Peak funding need without grants (INR)", "#,##0"),
        ("grants_tot", "Grants assumed (INR)", "#,##0"),
        ("mincash", "Lowest cash balance including grants (INR)", "#,##0;[Red]-#,##0"),
        ("runout", "First month cash goes negative", "0"),
        ("amb12", "Active ambulances M12", "0.0"),
        ("amb18", "Active ambulances M18", "0.0"),
        ("amb24", "Active ambulances M24", "0.0"),
        ("mrr12", "Subscription revenue M12 (INR / month)", "#,##0"),
        ("mrr24", "Subscription revenue M24 (INR / month)", "#,##0"),
        ("rev_y1", "Revenue M1-M12 (INR)", "#,##0"),
        ("rev_y2", "Revenue M13-M24 (INR)", "#,##0"),
        ("cost_y1", "Costs M1-M12 (INR)", "#,##0"),
        ("cost_y2", "Costs M13-M24 (INR)", "#,##0"),
        ("margin", "Gross margin at M24", "0%"),
    ]
    srow = {}
    for i, (k, label, fmt) in enumerate(items):
        rr = 5 + i
        srow[k] = rr
        sm.cell(rr, 1, label)
        for j, sh in enumerate(sheets):
            c = sm.cell(rr, 2 + j, f"='{sh}'!$B${K[k]}")
            c.number_format = fmt
            c.alignment = Alignment(horizontal="right")
    rr = 5 + len(items) + 1
    sm.cell(rr, 1, "Reconciliation with docs/business_plan.md §10 (top-down plan; ESTIMATE)").font = bold
    rr += 1
    sm.cell(rr, 1, "Plan: ambulances paying at end of year 1 (plan year 1 starts about M7, so end = M18)")
    for j, v in enumerate([10, 30, 60]):
        c = sm.cell(rr, 2 + j, v)
        c.font = blue
    rr += 1
    sm.cell(rr, 1, "Model: active ambulances at M18")
    for j in range(3):
        sm.cell(rr, 2 + j, f"={'BCD'[j]}{srow['amb18']}").number_format = "0.0"
    rr += 1
    sm.cell(rr, 1, "Plan Y1 revenue (lakh INR, plan year 1 = M7-M18) for reference")
    for j, v in enumerate([0.9, 2.7, 5.4]):
        sm.cell(rr, 2 + j, v).font = blue
    rr += 1
    sm.cell(rr, 1, "Note: the plan's Y3 revenue (12.6 lakh / 49.5 lakh / 1.44 crore) is outside this 24-month horizon and was built top-down; this model is bottom-up and, with a free trial and founding discount, shows lower early revenue.")
    sm.cell(rr, 1).alignment = Alignment(wrap_text=True)
    sm.row_dimensions[rr].height = 45
    rr += 2
    sm.cell(rr, 1, "Unit economics per ambulance per month at the selected list price (ESTIMATE)").font = bold
    rr += 1
    ue = [
        ("Revenue (list price)", f"=Inputs!C{rowof['list_price']}"),
        ("Cloud per ambulance", f"=-Inputs!C{rowof['cloud_amb']}"),
        ("Payment and bank fees", f"=-Inputs!C{rowof['list_price']}*Inputs!C{rowof['pay_pct']}"),
    ]
    start = rr
    for lbl, f in ue:
        sm.cell(rr, 1, lbl)
        sm.cell(rr, 2, f).number_format = "#,##0;-#,##0"
        rr += 1
    sm.cell(rr, 1, "Gross margin per ambulance per month").font = bold
    sm.cell(rr, 2, f"=SUM(B{start}:B{rr-1})").number_format = "#,##0"
    sm.cell(rr + 1, 1, "Gross margin %").font = bold
    sm.cell(rr + 1, 2, f"=B{rr}/B{start}").number_format = "0%"
    sm.cell(rr + 2, 1, "Support time (15-30 min per ambulance per month) is founder time and not in cash; plan §6 values it at INR 150-300.")

    # ----------------------------------------------------------- Assumptions
    wa = wb.create_sheet("Assumptions")
    wa["A1"] = "Every assumption, its value per scenario, label, source and weakness rank (1 = weakest, most likely to be wrong and most damaging)"
    wa["A1"].font = Font(bold=True, size=13)
    heads = ["#", "Assumption", "Unit", "Conservative", "Base", "Upside", "Label", "Source", "Weakness rank", "How to replace it with evidence"]
    for j, h in enumerate(heads, 1):
        c = wa.cell(3, j, h)
        c.font = white_b
        c.fill = hdr_fill
        c.alignment = Alignment(wrap_text=True)
    for col, w in zip("ABCDEFGHIJ", [5, 60, 12, 14, 14, 14, 22, 80, 14, 60]):
        wa.column_dimensions[col].width = w
    weak = {
        "list_price": (1, "Operator interviews: the price they pay today for GPS/software; Van Westendorp four questions (business_plan.md §5). First invoice."),
        "rate1": (2, "Count real conversations and trials by gate G3 (week 12); the funnel in execution_plan.md §2.1 is 40 contacts → 1 payer."),
        "rate2": (2, "Same; update after the first paid renewals."),
        "first_sign": (2, "Gate G2 (week 8): a trial with 3+ ambulances running."),
        "prayas_tot": (3, "Ask the CBIT cell and the PRAYAS centres (CIE, i-TIC) which call is open and whether a solo student qualifies."),
        "prayas_m1": (3, "Same; written timeline from the centre."),
        "churn": (4, "Measure after two renewals; until then it is a placeholder."),
        "amb_per_op": (5, "Count ambulances in the 30-name operator list."),
        "free_months": (6, "Whatever the first operators accept; pre-agree the price on day 0."),
        "stip1": (7, "Ask the PRAYAS centre if a founder stipend is an allowed cost."),
    }
    r = 4
    n = 1
    for it in INPUTS:
        if it[0] == "SEC":
            continue
        key, label, unit = it[0], it[1], it[2]
        rr_in = rowof[key]
        wa.cell(r, 1, n)
        wa.cell(r, 2, label).alignment = Alignment(wrap_text=True, vertical="top")
        wa.cell(r, 3, unit)
        for j, col in enumerate("DEF"):
            c = wa.cell(r, 4 + j, f"=Inputs!{col}{rr_in}")
            pct = unit.startswith("%")
            c.number_format = "0.0%" if pct else ("0.00" if unit == "ops/month" else "#,##0")
        wa.cell(r, 7, f"=Inputs!G{rr_in}")
        wa.cell(r, 8, f"=Inputs!H{rr_in}").alignment = Alignment(wrap_text=True, vertical="top")
        w = weak.get(key)
        wa.cell(r, 9, w[0] if w else "")
        wa.cell(r, 10, w[1] if w else "Keep as is until real data exists.").alignment = Alignment(wrap_text=True, vertical="top")
        r += 1
        n += 1
    wa.freeze_panes = "C4"

    # sheet order
    order = ["README", "Inputs", "Monthly", "Summary", "Assumptions", "Calc_Conservative", "Calc_Base", "Calc_Upside"]
    wb._sheets = [wb[s] for s in order]
    wb.active = 1
    wb.save(sys.argv[1] if len(sys.argv)>1 else "model_raw.xlsx")
    import json
    json.dump({"K": K, "R": R, "srow": srow, "rowof": rowof}, open((sys.argv[1] if len(sys.argv)>1 else "model_raw.xlsx")+".layout.json", "w"))


if __name__ == "__main__":
    build()
