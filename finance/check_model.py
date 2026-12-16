"""Scan a recalculated model.xlsx for formula errors and print the Summary sheet."""
import sys, openpyxl
wbv = openpyxl.load_workbook(sys.argv[1] if len(sys.argv) > 1 else "finance/model.xlsx", data_only=True)
wbf = openpyxl.load_workbook(sys.argv[1] if len(sys.argv) > 1 else "finance/model.xlsx")
bad, nform, empty = [], 0, []
for ws in wbf:
    for row in ws.iter_rows():
        for c in row:
            if isinstance(c.value, str) and c.value.startswith("="):
                nform += 1
                v = wbv[ws.title][c.coordinate].value
                if v is None: empty.append((ws.title, c.coordinate))
                if isinstance(v, str) and (v.startswith("#") or v.startswith("Err:")): bad.append((ws.title, c.coordinate, v))
print("formulas:", nform, "| errors:", len(bad), bad[:5], "| uncached:", len(empty))
if "-q" not in sys.argv:
    for r in wbv["Summary"].iter_rows(min_row=4, max_row=24, values_only=True):
        print([round(x) if isinstance(x, float) and abs(x) > 50 else (round(x,2) if isinstance(x,float) else x) for x in r[:5]])
