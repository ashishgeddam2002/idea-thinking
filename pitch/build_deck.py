"""Build pitch/deck.pptx and pitch/deck_notes.md.

Numbers on the financial slides are read from finance/model.xlsx (recalculated; Base scenario charted).
Run from the repo root:  python3 pitch/build_deck.py
"""
import copy
import openpyxl
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION, XL_TICK_LABEL_POSITION
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt
from lxml import etree

NAVY = RGBColor(0x12, 0x26, 0x3F)
BLUE = RGBColor(0x1F, 0x6F, 0xB2)
RED = RGBColor(0xC0, 0x39, 0x2B)
GREY = RGBColor(0x5B, 0x67, 0x70)
LIGHT = RGBColor(0xF1, 0xF4, 0xF8)
MID = RGBColor(0xD5, 0xDD, 0xE6)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
GREEN = RGBColor(0x2E, 0x7D, 0x5B)
AMBER = RGBColor(0xB7, 0x79, 0x1F)
PURPLE = RGBColor(0x6A, 0x4C, 0x93)
FONT = "Calibri"

TAGS = {"FACT": GREEN, "ESTIMATE": AMBER, "OPINION": PURPLE, "HYPOTHESIS": RED, "TO FILL": GREY, "SIMULATION": BLUE}

# ------------------------------------------------------------------ model data
wb = openpyxl.load_workbook("finance/model.xlsx", data_only=True)


def sheet_rows(name):
    ws = wb[name]
    d = {}
    for r in range(3, 80):
        lab = ws.cell(r, 1).value
        if lab:
            d[lab.strip()] = [ws.cell(r, c).value for c in range(2, 27)]  # B..Z (B = total / M24)
    return d


B = sheet_rows("Calc_Base")
SUM = {}
S = wb["Summary"]
for r in range(5, 30):
    lab = S.cell(r, 1).value
    if lab:
        SUM.setdefault(lab.strip(), [S.cell(r, c).value for c in (2, 3, 4)])
months = [wb["Calc_Base"].cell(4, c).value for c in range(3, 27)]
mlabels = [m.strftime("%b %y") for m in months]
rev = [v for v in B["Total revenue"][1:]]
sub = [v for v in B["Subscription revenue (MRR)"][1:]]
cost = [v for v in B["TOTAL COSTS"][1:]]
cumop = [v for v in B["Cumulative operating result (no grants)"][1:]]
cash = [v for v in B["Cash balance including grants (opening = own money)"][1:]]


def sv(prefix, i=None):
    for k, v in SUM.items():
        if k.startswith(prefix):
            return v if i is None else v[i]
    raise KeyError(prefix)


def be_text(i):
    m = sv("BREAK-EVEN (headline)", i)
    return "not within 24 mo" if isinstance(m, str) else f"M{m}"


def be_date(i):
    # calendar row follows the headline row
    keys = list(SUM.keys())
    k = [x for x in keys if x.startswith("BREAK-EVEN (headline)")][0]
    d = SUM[keys[keys.index(k) + 1]][i]
    return "" if isinstance(d, str) else d.strftime("%b %Y")


def lakh(x):
    return f"₹{x / 1e5:.1f} lakh"


# ------------------------------------------------------------------ pptx helpers
prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]
NOTES = []  # (title, notes text)


def tb(slide, x, y, w, h, paras, size=16, color=NAVY, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP,
       spacing=4, line=1.0):
    """paras: list of str | (str, dict) | list of runs. dict keys: size,bold,color,bullet,italic,space"""
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = Inches(0.05)
    tf.margin_top = tf.margin_bottom = Inches(0.03)
    first = True
    for p in paras:
        opts = {}
        if isinstance(p, tuple):
            p, opts = p
        runs = p if isinstance(p, list) else [(p, {})]
        para = tf.paragraphs[0] if first else tf.add_paragraph()
        first = False
        para.alignment = align
        para.space_after = Pt(opts.get("space", spacing))
        para.line_spacing = line
        if opts.get("bullet"):
            pPr = para._p.get_or_add_pPr()
            pPr.set("marL", "285750")
            pPr.set("indent", "-285750")
            bu = etree.SubElement(pPr, qn("a:buChar"))
            bu.set("char", "•")
        for text, ro in runs:
            r = para.add_run()
            r.text = text
            f = r.font
            f.name = FONT
            f.size = Pt(ro.get("size", opts.get("size", size)))
            f.bold = ro.get("bold", opts.get("bold", bold))
            f.italic = ro.get("italic", opts.get("italic", False))
            f.color.rgb = ro.get("color", opts.get("color", color))
    return box


def rect(slide, x, y, w, h, fill=LIGHT, line=None, shape=MSO_SHAPE.RECTANGLE, lw=1.0):
    s = slide.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    s.shadow.inherit = False
    if fill is None:
        s.fill.background()
    else:
        s.fill.solid()
        s.fill.fore_color.rgb = fill
    if line is None:
        s.line.fill.background()
    else:
        s.line.color.rgb = line
        s.line.width = Pt(lw)
    if shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        s.adjustments[0] = 0.06
    return s


def chip(slide, x, y, label, w=None, color=None):
    key = label.upper()
    color = color or TAGS.get(key, GREY)
    w = w or (0.2 + 0.105 * len(label))
    s = rect(slide, x, y, w, 0.3, fill=color, shape=MSO_SHAPE.ROUNDED_RECTANGLE)
    s.adjustments[0] = 0.4
    tf = s.text_frame
    tf.margin_left = tf.margin_right = Inches(0.03)
    tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = label
    r.font.size = Pt(11)
    r.font.bold = True
    r.font.name = FONT
    r.font.color.rgb = WHITE
    return s


def new_slide(title, sub=None, sources=None, tags=(), notes="", number=None):
    s = prs.slides.add_slide(BLANK)
    rect(s, 0, 0, 0.18, 7.5, fill=NAVY)
    rect(s, 0.18, 0, 0.06, 7.5, fill=RED)
    tb(s, 0.6, 0.32, 9.9 if tags else 12.0, 0.7, [title], size=28, bold=True, anchor=MSO_ANCHOR.TOP)
    if sub:
        tb(s, 0.6, 1.02, 11.6, 0.5, [sub], size=16, color=GREY)
    # tags top right
    x = 12.75
    for t in reversed(tags):
        w = 0.2 + 0.105 * len(t)
        x -= w
        chip(s, x, 0.4, t, w=w)
        x -= 0.08
    # footer
    rect(s, 0.6, 6.98, 12.1, 0.01, fill=MID)
    foot = "Draft, Dec 2026  ·  Demo stage, no customers yet  ·  Numbers are ESTIMATES unless labelled FACT"
    tb(s, 0.6, 7.03, 9.5, 0.3, [foot], size=11, color=GREY)
    n = len(prs.slides)
    tb(s, 12.0, 7.03, 0.7, 0.3, [str(n)], size=11, color=GREY, align=PP_ALIGN.RIGHT)
    if sources:
        tb(s, 0.6, 6.62, 12.1, 0.34, [sources], size=11, color=GREY)
    NOTES.append((title, notes))
    s.notes_slide.notes_text_frame.text = notes
    return s


def table(slide, x, y, w, colw, rows, header=True, size=14, rowh=0.5, hdr_fill=NAVY, first_bold=True, fills=None):
    shp = slide.shapes.add_table(len(rows), len(colw), Inches(x), Inches(y), Inches(w), Inches(rowh * len(rows)))
    t = shp.table
    tblPr = t._tbl.tblPr
    # remove the default style banding
    tblPr.set("firstRow", "0")
    tblPr.set("bandRow", "0")
    for j, cw in enumerate(colw):
        t.columns[j].width = Inches(cw)
    for i, row in enumerate(rows):
        t.rows[i].height = Inches(rowh)
        for j, val in enumerate(row):
            c = t.cell(i, j)
            c.margin_left = c.margin_right = Inches(0.08)
            c.margin_top = c.margin_bottom = Inches(0.04)
            c.vertical_anchor = MSO_ANCHOR.MIDDLE
            c.fill.solid()
            if header and i == 0:
                c.fill.fore_color.rgb = hdr_fill
            elif fills and (i, j) in fills:
                c.fill.fore_color.rgb = fills[(i, j)]
            else:
                c.fill.fore_color.rgb = LIGHT if i % 2 else WHITE
            tf = c.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            runs = val if isinstance(val, list) else [(str(val), {})]
            for text, ro in runs:
                r = p.add_run()
                r.text = text
                r.font.name = FONT
                r.font.size = Pt(ro.get("size", size))
                hdr = header and i == 0
                r.font.bold = ro.get("bold", hdr or (first_bold and j == 0))
                r.font.color.rgb = ro.get("color", WHITE if hdr else NAVY)
    return t


def style_chart(ch, title, size=12, legend=True):
    ch.has_title = True
    ch.chart_title.text_frame.text = title
    p = ch.chart_title.text_frame.paragraphs[0]
    p.runs[0].font.size = Pt(14)
    p.runs[0].font.bold = True
    p.runs[0].font.name = FONT
    p.runs[0].font.color.rgb = NAVY
    ch.font.size = Pt(size)
    ch.font.name = FONT
    ch.font.color.rgb = GREY
    ch.has_legend = legend
    if legend:
        ch.legend.position = XL_LEGEND_POSITION.BOTTOM
        ch.legend.include_in_layout = False
        ch.legend.font.size = Pt(12)
    va = ch.value_axis
    va.major_gridlines.format.line.color.rgb = MID
    va.format.line.fill.background()
    va.tick_labels.font.size = Pt(size)
    ca = ch.category_axis
    ca.tick_labels.font.size = Pt(size)
    ca.format.line.color.rgb = MID
    ca.tick_label_position = XL_TICK_LABEL_POSITION.LOW
    # label every 3rd month
    cax = ca._element
    for tag in ("c:tickLblSkip", "c:tickMarkSkip"):
        e = etree.SubElement(cax, qn(tag))
        e.set("val", "3")
    # schema order fix: move skip elements before noMultiLvlLbl if present
    nm = cax.find(qn("c:noMultiLvlLbl"))
    if nm is not None:
        cax.remove(nm)
        cax.append(nm)


def line_series(ch, idx, color, width=2.75, dash=False):
    s = ch.plots[0].series[idx]
    s.format.line.color.rgb = color
    s.format.line.width = Pt(width)
    s.smooth = False
    s.marker.style = None
    from pptx.enum.chart import XL_MARKER_STYLE
    s.marker.style = XL_MARKER_STYLE.NONE
    if dash:
        from pptx.enum.dml import MSO_LINE
        s.format.line.dash_style = MSO_LINE.DASH


# =================================================================== SLIDE 1: title
s = prs.slides.add_slide(BLANK)
rect(s, 0, 0, 13.333, 7.5, fill=NAVY)
rect(s, 0, 0, 0.35, 7.5, fill=RED)
tb(s, 1.0, 1.0, 11, 0.5, ["PITCH DRAFT  ·  DECEMBER 2026"], size=14, color=RGBColor(0xA9, 0xBC, 0xD0), bold=True)
tb(s, 1.0, 1.7, 11.3, 1.2, ["[Product name: to fill]"], size=48, color=WHITE, bold=True)
tb(s, 1.0, 3.0, 10.8, 1.5, ["No-hardware operations software for private ambulance operators, with a give-way alert built in."],
   size=26, color=WHITE)
tb(s, 1.0, 4.9, 11, 0.9, [
    ("[Founder name: to fill]  ·  M.Tech student, CBIT  ·  Hyderabad", {"size": 20, "color": WHITE, "bold": True}),
    ("Solo founder  ·  own money invested: ₹0  ·  stage: demo, no customers yet", {"size": 16, "color": RGBColor(0xA9, 0xBC, 0xD0)}),
])
tb(s, 1.0, 6.5, 11.5, 0.6, ["Every number is labelled FACT (with a link), ESTIMATE, OPINION or [to fill]. No novelty or patent claim is made."],
   size=13, color=RGBColor(0xA9, 0xBC, 0xD0))
n1 = ("Open with one sentence: we help small private ambulance operators run dispatch and show their response times, using the phone that is already in the ambulance. "
      "Say the three honest things early: I am a solo M.Tech student, I have put in no money of my own, and I have no customers yet. "
      "Then say what I am asking for today (slide 12) so the panel knows how to listen. "
      "Product name and my name are placeholders to fill before sending. Do not claim the alert is new: it is a feature, and similar alerts exist abroad.")
NOTES.append(("Title", n1))
s.notes_slide.notes_text_frame.text = n1

# =================================================================== SLIDE 2: problem
s = new_slide(
    "Problem: the duty is clear; the proof is missing",
    tags=("FACT", "HYPOTHESIS"),
    sources="Sources: MV Act s.194E (indiankanoon.org/doc/132499746); Driving Regulations 2017 reg. 27(5) (indiankanoon.org/doc/21177923). Hypotheses: docs/business_plan.md §1.2.",
    notes=("Left side is law, which I can link. Section 194E of the Motor Vehicles Act punishes failing to draw to the side for an ambulance with up to six months in prison, a ten thousand rupee fine, or both. "
           "Regulation 27(5) of the 2017 Driving Regulations says drive to the left, as close as practicable to the kerb, and stop if required. "
           "Right side is NOT evidence yet. It is what I am testing in interviews: that small operators dispatch by phone call and WhatsApp with no record of response times, and that hospitals or corporate clients ask for proof they cannot cheaply give. "
           "I will replace the right-hand box with 'X of Y operators said...' after the interviews. Until then, say plainly that it is a hypothesis. "
           "Be ready for: 'is the problem real?' Answer: the law is real; the operator pain is what the next three weeks of interviews test, and I have written down in advance what result would make me stop (slide 10)."))
rect(s, 0.6, 1.5, 5.9, 4.95, fill=LIGHT)
chip(s, 0.85, 1.7, "FACT")
tb(s, 1.6, 1.65, 4.8, 0.4, ["What the law says"], size=20, bold=True)
tb(s, 0.85, 2.3, 5.4, 4.0, [
    ([("MV Act s.194E. ", {"bold": True}), ("Failing to draw to the side of the road for an ambulance: up to 6 months in prison, a ₹10,000 fine, or both.", {})], {"bullet": True, "space": 10}),
    ([("Driving Regulations 2017, reg. 27(5). ", {"bold": True}), ("Drive to the left as close as practicable to the kerb, and stop if required.", {})], {"bullet": True, "space": 10}),
    ("So the duty is clear. What is missing is a practical way for a driver ahead to know, in time, that an ambulance is coming.", {"color": GREY, "size": 15}),
], size=19)
rect(s, 6.85, 1.5, 5.85, 4.95, fill=WHITE, line=RED, lw=2)
chip(s, 7.1, 1.7, "HYPOTHESIS")
tb(s, 8.45, 1.65, 4.2, 0.4, ["What we are testing"], size=20, bold=True)
tb(s, 7.1, 2.3, 5.4, 3.0, [
    ([("H1. ", {"bold": True}), ("Small operators dispatch by phone call and WhatsApp, with no record of response times.", {})], {"bullet": True, "space": 10}),
    ([("H2. ", {"bold": True}), ("Hospitals and corporate clients ask for response-time proof; operators can't produce it cheaply.", {})], {"bullet": True, "space": 10}),
], size=17)
rect(s, 7.1, 5.0, 5.35, 1.2, fill=LIGHT)
tb(s, 7.2, 5.05, 5.15, 1.1, [
    ("Interview result", {"bold": True, "size": 14, "color": GREY}),
    ("“X of Y operators said …”  [to fill]", {"size": 17, "bold": True}),
    ("Not yet evidence. Until interviews confirm it, this is a hypothesis.", {"size": 13, "color": GREY}),
])

# =================================================================== SLIDE 3: solution
s = new_slide(
    "Solution: dispatch, ETA and reports on one phone",
    sub="The phone already in the ambulance. Nothing to fit; the alert is an optional extra.",
    tags=("OPINION",),
    sources="Scope: docs/business_plan.md §2; docs/execution_plan.md §1.2. Concept cards only: screenshots [to fill] once built. The alert exists today only as a browser simulation (alert_sim/demo.html).",
    notes=("Walk the four cards left to right. Crew app: one big button to start an emergency run, then one tap per stage: call received, dispatched, at scene, left scene, at hospital. "
           "Dispatch map: the owner sees every ambulance, who is free, who is on a run, and can send a no-login ETA link to the receiving hospital. "
           "Monthly report: median and 90th-percentile times per stage, per ambulance: something the owner can show a hospital or a company. "
           "Fourth card is deliberately smaller and visually separate: the give-way alert is opt-in, voice and vibration first, says 'move left if safe', never 'move right', and fails silent if data is stale. English, Telugu, Hindi. "
           "For two-wheeler riders a reduced handlebar screen is blocked until a legal check on phone use passes (legal check L1, due week 7). "
           "Be straight about status: these are concepts; the only thing that runs today is the browser simulation of the alert, labelled as a simulation. No patient data is collected anywhere."))
cards = [
    ("1", "Crew app", "Opens in the browser of the Android phone already in the ambulance. One big “Start emergency run” button, then one tap per stage.", NAVY),
    ("2", "Dispatch map", "Every ambulance live: free or on a run. A no-login ETA link for the receiving hospital.", NAVY),
    ("3", "Monthly report", "Call-to-dispatch, dispatch-to-scene, scene-to-hospital times per run: median and 90th percentile.", NAVY),
    ("4", "Give-way alert (optional, later)", "Opted-in drivers ahead hear “Ambulance behind you. Move left if safe.” Never “move right”. Voice and vibration first. English, Telugu, Hindi.", RED),
]
x0, wcard, gap = 0.6, 2.9, 0.17
for i, (n, ttl, body, col) in enumerate(cards):
    x = x0 + i * (wcard + gap)
    rect(s, x, 1.75, wcard, 3.95, fill=LIGHT)
    rect(s, x, 1.75, wcard, 0.09, fill=col)
    tb(s, x + 0.15, 1.95, 0.6, 0.6, [n], size=30, bold=True, color=col)
    tb(s, x + 0.15, 2.6, wcard - 0.3, 0.8, [ttl], size=19, bold=True)
    tb(s, x + 0.15, 3.3, wcard - 0.3, 2.2, [body], size=16, color=NAVY)
chip(s, 0.6 + 3 * (wcard + gap) + 0.15, 5.25, "SIMULATION ONLY TODAY", w=2.55, color=BLUE)
rect(s, 0.6, 6.02, 12.1, 0.5, fill=WHITE, line=MID)
tb(s, 0.7, 6.06, 11.9, 0.45, [[("Never collected: ", {"bold": True}), ("patient names, diagnoses, caller numbers. Servers in India (target, to confirm). The operator owns its data.", {})]], size=15, anchor=MSO_ANCHOR.MIDDLE)

# =================================================================== SLIDE 4: who pays
s = new_slide(
    "Who pays: small and mid private operators first",
    sub="Buyer map. The driver network has no payer; an operator has a budget and a reason.",
    tags=("OPINION",),
    sources="Source: docs/business_plan.md §4. Number of operators in the first segment in Hyderabad: [to fill] (target list of 30-40 names in progress).",
    notes=("This is the buyer map and it is my judgement, not data. First priority is the small and mid-size private operator, five to fifty ambulances, where the owner signs and the dispatcher and crew use it. "
           "Second, hospital in-house fleets. Large aggregators such as RED.Health and Medulance appear to run their own platforms, so I treat them as partners or a research conversation, not as likely buyers: I think they are more likely to build than buy. "
           "State 108 and gig platforms are 'not now': 108 has slow procurement and unclear data ownership; gig platforms publish no partner SDK. "
           "I do not yet know how many segment-one operators exist in Hyderabad: that is a placeholder I fill from the 30-name list. Do not say a number you cannot source."))
rows = [
    ["Segment", "Who signs", "Why they might pay (hypothesis)", "Priority"],
    ["Small / mid private operators (5-50 ambulances)", "Owner", "Proof of response time for clients; less dispatch chaos", [("1: first", {"bold": True, "color": GREEN})]],
    ["Hospital in-house fleets", "Hospital admin / ops head", "Incoming-ambulance ETA; fleet use", [("2", {"bold": True})]],
    ["Large aggregators (RED.Health, Medulance)", "Head of product / operations", "Likely run their own tech: partner, not buyer", [("3: partner", {"bold": True})]],
    ["Corporate, event, industrial EMS contracts", "Facility or HSE manager", "SLA reports; reached through the operator", [("4", {"bold": True})]],
    ["State 108 (EMRI GHS)", "State health department", "Slow procurement; data ownership unknown", [("Not now", {"bold": True, "color": RED})]],
    ["Gig platforms, map apps", "Partnerships team", "No partner SDK; labour-law scrutiny of rider monitoring", [("Not now", {"bold": True, "color": RED})]],
]
table(s, 0.6, 1.65, 12.1, [4.0, 2.4, 4.2, 1.5], rows, size=14, rowh=0.68)

# =================================================================== SLIDE 5: pivot
s = new_slide(
    "Why we pivoted: the driver network has no payer",
    sub="Our first idea was a give-way alert network for gig drivers. Earlier research broke its business case.",
    tags=("FACT", "OPINION"),
    sources="Sources: docs/business_plan.md §1.3; Telangana Act 21 of 2026 (prsindia.org, details UNVERIFIED); prior art in docs/paper_plan.md §3. Not legal advice.",
    notes=("This slide is about honesty, and panels tend to trust a founder who shows it. "
           "The original idea assumed gig platforms would install or forward an alert. Research found no partner SDK from them, and rising union and labour-law pressure on rider monitoring; Telangana has a 2026 gig-worker Act (I have not verified its details). "
           "It also assumed someone pays drivers to give way: nobody anywhere does. And it assumed the alert is defensible: there is prior art, such as HAAS Alert and Waze emergency alerts, and patents I have not read, so there is no moat. "
           "The legal question on using a phone while driving is also unresolved. "
           "So the alert became a feature and a research pilot, and an operator, who has a budget, becomes the customer. I also keep a written platform API spec for the day a map or gig platform asks. "
           "Do not describe the alert as novel or patented."))
rows = [
    ["We assumed…", "Research found…", "So…"],
    ["Gig platforms (Rapido, Uber, Zomato…) will carry the alert", "No partner SDK published; union and Labour Ministry pressure on rider monitoring", "Distribution through platforms is blocked for now"],
    ["Someone pays drivers to give way", "Nobody anywhere pays drivers to give way", "No revenue in the driver network"],
    ["The alert is defensible", "Prior art exists (HAAS Alert, Waze, patents not read)", "No moat: compete on service, not technology"],
    ["A phone alert is legal to use while driving", "2020 phone-use proviso is not verified; two-wheelers least clear", "Voice and vibration first; two-wheeler screen blocked until legal check L1"],
]
table(s, 0.6, 1.75, 12.1, [3.9, 4.3, 3.9], rows, size=14, rowh=0.78)
rect(s, 0.6, 5.85, 12.1, 0.7, fill=NAVY)
tb(s, 0.8, 5.88, 11.7, 0.65, [[("Now: ", {"bold": True, "color": WHITE}), ("sell operator software. Keep the alert as an opt-in feature, a research pilot, and an API spec for later.", {"color": WHITE})]],
   size=17, anchor=MSO_ANCHOR.MIDDLE)

# =================================================================== SLIDE 6: why now
s = new_slide(
    "Why now",
    tags=("FACT",),
    sources="Sources: PIB note, Nov 2025 (static.pib.gov.in); YourStory, May 2024; Waze Help. DPDP main-duty date partly from a secondary source. Links: deck_notes.md.",
    notes=("Four reasons, each with a source on the slide. "
           "One: the DPDP Rules were notified in November 2025 and the main duties are due around May 2027 (the exact date is partly from a secondary source, so say 'about'). Operators will need a software processor that treats location data carefully; privacy by design is a selling point, not just compliance. "
           "Two: there are funded private emergency operators in Hyderabad: RED.Health raised a 20 million dollar Series B in May 2024. That proves the market exists, and also that big players build their own tech. "
           "Three: open routing (OSRM on OpenStreetMap) and cheap Android phones let a no-hardware product exist at small-operator prices. That cheapness is my opinion, the open-source part is fact. "
           "Four: emergency-vehicle alerts are spreading abroad, for example in Waze, so buyers already understand the idea. "
           "Footnote on the slide: scrutiny of gig-worker monitoring is a reason NOT to depend on gig platforms."))
cards = [
    ("DPDP Rules", "Notified Nov 2025; main duties due about May 2027. Operators will need processors that handle location data carefully.", "PIB"),
    ("Funded operators in Hyderabad", "RED.Health raised a US$20 million Series B in May 2024. The market exists, and big players build their own tech.", "YourStory"),
    ("No-hardware is now cheap", "Open routing (OSRM, OpenStreetMap) and ordinary Android phones make a software-only product possible.", "Open source"),
    ("Buyers know the idea", "Emergency-vehicle alerts are spreading abroad (Waze, HAAS Alert), so the concept needs little explaining.", "Waze Help"),
]
for i, (t, body, src) in enumerate(cards):
    x = 0.6 + (i % 2) * 6.1
    y = 1.4 + (i // 2) * 2.45
    rect(s, x, y, 5.95, 2.25, fill=LIGHT)
    rect(s, x, y, 0.09, 2.25, fill=BLUE)
    tb(s, x + 0.3, y + 0.15, 5.4, 0.5, [t], size=21, bold=True)
    tb(s, x + 0.3, y + 0.75, 5.4, 1.2, [body], size=16)
    tb(s, x + 0.3, y + 1.85, 5.4, 0.3, [f"Source: {src}"], size=12, color=GREY)
tb(s, 0.6, 6.33, 12.1, 0.3, ["Rising scrutiny of gig-worker monitoring (Telangana Act 21 of 2026) is a reason not to depend on gig platforms."], size=13, color=GREY)

# =================================================================== SLIDE 7: business model
s = new_slide(
    "Business model: per ambulance, per month",
    sub="Software subscription. Untested with any buyer: every number here is an estimate.",
    tags=("ESTIMATE",),
    sources="Sources: docs/business_plan.md §5-6; docs/execution_plan.md §2, §4.1. Support time is founder time. GST not included (to confirm with a CA).",
    notes=("Offer, from the execution plan: 30 days free for up to ten ambulances, then a founding price of 1,000 rupees per ambulance per month for the first three paid months for the first five customers, then a list price of 1,500 rupees, with a minimum of 5,000 rupees per operator per month so small fleets are still worth serving. The range I will test in interviews is 1,000 to 2,000. "
           "Note: the earlier pitch outline said a 90-day free pilot; the newer execution plan shortens it to 30 days, because a long free pilot delays the first rupee and tests nothing about willingness to pay. The financial model's Conservative case uses the 90-day version. "
           "Right side: cost per ambulance per month. Cloud is about 50 to 150 rupees, support time 150 to 300 (that is my time, not cash), payment fees 0 to 30. That gives a gross margin of about 70 to 85 percent in the plan; the model, which leaves founder time out of cash costs, shows about 90 percent. "
           "A typical first customer with 10 ambulances is 15,000 rupees a month, 1.8 lakh a year. "
           "Honest caveat: it only works if one person can serve 100 or more ambulances, which means self-serve onboarding. Churn is unknown; I will measure it after the first renewals."))
steps = [("30 days", "free trial, up to 10 ambulances", GREY), ("₹1,000", "founding price per ambulance per month, first 3 paid months, first 5 customers", BLUE),
         ("₹1,500", "list price per ambulance per month (range to test: ₹1,000-2,000)", NAVY), ("₹5,000", "minimum per operator per month after the founding period", NAVY)]
for i, (big, small, col) in enumerate(steps):
    y = 1.65 + i * 1.18
    rect(s, 0.6, y, 6.3, 1.05, fill=LIGHT)
    rect(s, 0.6, y, 0.09, 1.05, fill=col)
    tb(s, 0.85, y + 0.08, 2.0, 0.9, [big], size=28, bold=True, color=col, anchor=MSO_ANCHOR.MIDDLE)
    tb(s, 2.8, y + 0.08, 4.0, 0.9, [small], size=15, anchor=MSO_ANCHOR.MIDDLE)
rows = [
    ["Per ambulance per month, at ₹1,500", "₹"],
    ["Revenue (list price)", "1,500"],
    ["Cloud (server, broker, storage)", "50-150"],
    ["Payment collection", "0-30"],
    ["Support and onboarding (founder time)", "150-300"],
    [[("Gross margin", {"bold": True})], [("about 70-85%", {"bold": True, "color": GREEN})]],
]
table(s, 7.25, 1.65, 5.45, [3.95, 1.5], rows, size=14, rowh=0.52)
rect(s, 7.25, 4.95, 5.45, 1.5, fill=NAVY)
tb(s, 7.45, 5.0, 5.1, 1.4, [
    ("Typical first customer (ESTIMATE)", {"size": 13, "color": RGBColor(0xA9, 0xBC, 0xD0), "bold": True}),
    ("10 ambulances = ₹15,000 a month = ₹1.8 lakh a year", {"size": 19, "color": WHITE, "bold": True}),
    ("Churn: unknown [to fill after first renewals]", {"size": 13, "color": RGBColor(0xA9, 0xBC, 0xD0)}),
])

# =================================================================== SLIDE 8: financial outlook (charts from model)
s = new_slide(
    "Financial outlook: break-even is late, needs a grant",
    sub="24-month model, Base scenario charted. M1 = Dec 2026. All inputs are estimates; there is no revenue yet.",
    tags=("ESTIMATE",),
    sources="Source: finance/model.xlsx (live formulas; every input has a label and a source in its Inputs sheet).",
    notes=(f"Everything on this slide comes from the financial model in finance/model.xlsx, Base scenario; the three scenarios sit in the table. Every input is an estimate or assumption with its source listed in the model. "
           f"Left chart: monthly subscription revenue against total costs. Revenue starts at M5 in the Base case, after a 30-day trial, and one-off custom-build revenue is left out of the line. Costs jump when the grant arrives, because the founder stipend, legal, incorporation and pilot costs are all modelled as grant-gated: with zero own money they cannot happen earlier. "
           f"Right chart: cumulative cash. The grey line is the business without grants: its lowest point, about {lakh(sv('Peak funding need', 1))} in Base, is the peak funding need. The blue line adds the assumed grants. "
           f"Break-even, defined as subscription revenue covering running costs plus the founder's stipend, with no hires, is {be_text(1)} ({be_date(1)}) in Base, {be_text(2)} ({be_date(2)}) in Upside, and not within 24 months in Conservative. If hires are included at the dates set in the model, Base does not break even within 24 months. "
           f"Weakest assumptions, in order: operators paying at all; the pace of signing from a standing start; grant size and timing. "
           f"The plan in the business plan was top-down (ambulances 10/30/60 at the end of year 1); the model is bottom-up and gives {sv('Active ambulances M18', 0):.0f} / {sv('Active ambulances M18', 1):.0f} / {sv('Active ambulances M18', 2):.0f} at month 18. Neither is measured."))
cd = CategoryChartData()
cd.categories = mlabels
cd.add_series("Subscription revenue", [round(v / 1000, 1) for v in sub])
cd.add_series("Total costs", [round(v / 1000, 1) for v in cost])
gf = s.shapes.add_chart(XL_CHART_TYPE.LINE, Inches(0.5), Inches(1.45), Inches(6.2), Inches(3.0), cd)
ch = gf.chart
style_chart(ch, "Monthly revenue vs costs, Base (₹ thousand)")
line_series(ch, 0, BLUE)
line_series(ch, 1, RED)
ch.value_axis.tick_labels.number_format = '#,##0'
ch.value_axis.tick_labels.number_format_is_linked = False
cd2 = CategoryChartData()
cd2.categories = mlabels
cd2.add_series("Without grants", [round(v / 1e5, 2) for v in cumop])
cd2.add_series("With assumed grants", [round(v / 1e5, 2) for v in cash])
gf2 = s.shapes.add_chart(XL_CHART_TYPE.LINE, Inches(6.75), Inches(1.45), Inches(6.2), Inches(3.0), cd2)
ch2 = gf2.chart
style_chart(ch2, "Cumulative cash, Base (₹ lakh)")
line_series(ch2, 0, GREY, dash=True)
line_series(ch2, 1, BLUE)
ch2.value_axis.tick_labels.number_format = '0.0'
ch2.value_axis.tick_labels.number_format_is_linked = False
rows = [["Scenario (ESTIMATES)", "Break-even month*", "Ambulances, M24", "Subscription revenue, M24 (per month)", "Peak funding need, no grants"]]
for i, nm in enumerate(["Conservative", "Base", "Upside"]):
    be = be_text(i)
    if be_date(i):
        be += f" ({be_date(i)})"
    rows.append([nm, be, f"{sv('Active ambulances M24', i):.0f}", f"₹{sv('Subscription revenue M24', i):,.0f}", lakh(sv('Peak funding need', i))])
table(s, 0.6, 4.6, 12.1, [2.4, 2.8, 1.9, 3.0, 2.0], rows, size=13, rowh=0.42)
tb(s, 0.6, 6.33, 12.1, 0.3, ["*Subscription revenue covers running costs + founder stipend (no hires), sustained to M24. With hires at the model's dates, only Upside breaks even (M24)."], size=11, color=GREY)

# =================================================================== SLIDE 9: competition
s = new_slide(
    "Competition: crowded; we compete on fit and service",
    tags=("FACT", "OPINION"),
    sources="Sources: docs/business_plan.md §8 (links there). No patent search done; two US patents named there not read. Not a freedom-to-operate opinion.",
    notes=("Read the table as 'who could serve the same buyer'. RED.Health has its own platform and could build all of this in-house. Medulance has GPS booking, dispatch and dashboards in its cities. eSahai in Hyderabad did cloud fleet management for hospitals and fleet owners in a 2017 report; I do not know its current status. Drlogy sells hospital software with an ambulance module. Ziqitza runs its own dispatch platform and sells fleet tracking. Mappls serves government control rooms. Generic GPS vendors are the real risk: cheap tracking may be 'good enough'. "
           "For the alert, prior art includes HAAS Alert, Waze, the Dutch national feed and two US patents I have not read. I make no novelty claim and no freedom-to-operate claim; a patent search has not been done. "
           "Our intended difference is opinion, not proof: no hardware, a price small operators can pay, Telugu and Hindi, reports designed for the client conversations operators already have, and privacy by design. "
           "Say it out loud: none of this is a moat. The defensible parts, if any, are customer relationships, operator data and speed of service."))
rows = [
    ["Name", "What it is", "Overlap with us"],
    ["RED.Health (Hyderabad)", "Operator and aggregator, own tech platform", "High: could build this in-house"],
    ["Medulance (Delhi)", "Aggregator with GPS booking, dispatch, dashboards", "High in its cities"],
    ["eSahai (Hyderabad)", "Cloud fleet management (2017 report; status unverified)", "Direct, same city"],
    ["Drlogy", "Hospital software with an ambulance module", "Direct for hospital fleets"],
    ["Ziqitza (ZHL)", "Large EMS operator; own dispatch; sells fleet tracking", "Medium"],
    ["Mappls", "Dispatch and routing for emergency control rooms", "Medium (government side)"],
    ["Generic GPS / telematics vendors", "Trackers with dashboards", "Medium: cheap tracking may be “good enough”"],
    ["HAAS Alert, Waze (abroad)", "Driver alerts for emergency vehicles", "Prior art for the alert"],
]
table(s, 0.6, 1.3, 12.1, [3.4, 5.2, 3.5], rows, size=14, rowh=0.5)
rect(s, 0.6, 5.95, 12.1, 0.62, fill=NAVY)
tb(s, 0.8, 5.97, 11.7, 0.58, [[("None of this is a moat. ", {"bold": True, "color": WHITE}),
                              ("Our intended edge (opinion): no hardware, small-operator price, Telugu/Hindi, reports for client conversations, privacy by design. Relationships and service are the moat.", {"color": WHITE})]],
   size=14, anchor=MSO_ANCHOR.MIDDLE)

# =================================================================== SLIDE 10: traction and plan
s = new_slide(
    "Traction: none yet; here is what comes next",
    tags=("FACT", "TO FILL"),
    sources="Sources: docs/execution_plan.md §3 (gates G1-G3, 12-week calendar from 30 Nov 2026), docs/business_plan.md §11. Dates are plan dates, not results. Interview count [to fill].",
    notes=("Say it first and plainly: zero customers, zero pilots, zero letters of intent, and no existing contact at any operator. All outreach is cold. What exists today is a browser simulation of the alert, labelled as a simulation, and a set of written plans. Interviews completed so far: [to fill]. "
           "Then the dated milestones, which are plan dates, not results. Gate G1, week 4, 21 December: the crew app works on two phones on a real drive; at least 30 contacts made; at least 6 conversations with owners or managers; at least 2 say they would try it. If fewer than 2 are interested, change segment for 4 weeks; still fewer than 2 by week 8, stop the operator business and keep the paper. "
           "Gate G2, week 8, 18 January: one free trial running with at least 3 ambulances. By 25 January, 10 or more cold-outreach interviews. "
           "Gate G3, week 12, 15 February: one signed paid order or invoice, or a signed custom-build letter with half paid. If there are zero paying customers after two completed trials, the price or product is wrong: five 'why not' interviews, then re-price once or stop the subscription business. "
           "These kill rules are fixed in advance so that I cannot move the goalposts. Update this slide with real numbers the day any gate is reached."))
rect(s, 0.6, 1.4, 4.6, 5.1, fill=WHITE, line=RED, lw=2.5)
tb(s, 0.85, 1.5, 4.2, 0.4, ["Today: demo stage"], size=22, bold=True, color=RED)
tb(s, 0.85, 2.1, 4.2, 4.3, [
    ([("0", {"size": 30, "bold": True, "color": RED}), ("  customers", {"size": 18})], {"space": 0}),
    ([("0", {"size": 30, "bold": True, "color": RED}), ("  pilots", {"size": 18})], {"space": 0}),
    ([("0", {"size": 30, "bold": True, "color": RED}), ("  letters of intent", {"size": 18})], {"space": 8}),
    ("No existing contact at any operator: all outreach is cold.", {"size": 15, "bullet": True, "space": 6}),
    ("Exists: a browser simulation of the alert (labelled simulation) and written plans.", {"size": 15, "bullet": True, "space": 6}),
    ("Interviews done: [to fill]", {"size": 15, "bullet": True, "bold": True}),
])
gates = [
    ("21 Dec 2026", "Gate G1 (week 4)", "Crew app works on 2 phones on a real drive; 30+ contacts; 6+ owner conversations; 2+ would try it"),
    ("18 Jan 2027", "Gate G2 (week 8)", "1+ free trial running with 3+ ambulances"),
    ("25 Jan 2027", "Interviews (week 9)", "10+ cold-outreach interviews: operators, hospitals, crews"),
    ("15 Feb 2027", "Gate G3 (week 12)", "1+ signed paid order or invoice (or half-paid custom build)"),
]
tb(s, 5.5, 1.4, 7.2, 0.4, ["Next milestones (plan dates, not results)"], size=18, bold=True)
for i, (d, g, t) in enumerate(gates):
    y = 1.95 + i * 1.05
    rect(s, 5.5, y, 7.2, 0.93, fill=LIGHT)
    rect(s, 5.5, y, 0.09, 0.93, fill=BLUE)
    tb(s, 5.7, y + 0.04, 1.75, 0.85, [(d, {"bold": True, "size": 15}), (g, {"size": 12, "color": GREY})], anchor=MSO_ANCHOR.MIDDLE, spacing=0)
    tb(s, 7.5, y + 0.04, 5.1, 0.85, [t], size=14, anchor=MSO_ANCHOR.MIDDLE)
rect(s, 5.5, 6.15, 7.2, 0.45, fill=NAVY)
tb(s, 5.6, 6.16, 7.0, 0.43, [[("Kill rule, fixed in advance: ", {"bold": True, "color": WHITE}), ("0 payers after 2 completed trials → re-price once, or stop.", {"color": WHITE})]], size=13, anchor=MSO_ANCHOR.MIDDLE)

# =================================================================== SLIDE 11: team
s = new_slide(
    "Team: one founder, and the gaps are the plan",
    tags=("FACT", "TO FILL"),
    sources="Sources: founder's answers (docs/questions_for_founder.md, unverified); docs/business_plan.md §13; CBIT IPR policy §4.1.2 (cbit.ac.in). Names [to fill].",
    notes=("I am the only person on this. I am an M.Tech student in my third semester at CBIT, Hyderabad, mostly project work, and I have built and deployed a web application with AI-assisted coding. I speak English, Hindi and Telugu. "
           "The gaps are real and I would rather name them than hide them. No Android experience: so the crew app is web first, and the native driver app, which only the alert and the paper need, comes later with a CBIT student for project credit and a peer code review. No sales experience and no operator contacts: a mentor from the CBIT startup cell or alumni, and an interview-first approach. No EMS domain adviser yet: I need one hour a month from an emergency doctor or a retired operator manager. No legal or privacy support yet: the incubator legal clinic or a law-school clinic, with ten written questions ready. "
           "CBIT's backing is what I was told: that CBIT supports the work if the paper is strong enough. I have not got that in writing. "
           "One fact that matters to an investor: CBIT's IPR policy says software developed using CBIT resources stays with CBIT. Until ownership is settled in writing I build on my own laptop and my own internet outside lab hours. "
           "Co-founder: open question, and I would welcome one with sales or Android skills."))
rows = [
    ["Role", "Today", "Gap", "Cheapest fix"],
    ["Founder: product, build", "Solo M.Tech student (3rd sem), CBIT Hyderabad; builds web apps with AI help; English, Hindi, Telugu", "No Android or sales experience", "Web app first; CBIT student reviewer for Android"],
    ["Sales and operations", "None; no operator contacts", [("High", {"bold": True, "color": RED})], "Mentor from CBIT cell or alumni; cold outreach"],
    ["EMS domain", "None", [("High", {"bold": True, "color": RED})], "Adviser, 1 hour a month: [to fill name]"],
    ["Android engineering", "None", [("High", {"bold": True, "color": RED})], "CBIT student for project credit"],
    ["Legal and privacy", "None", [("High, for the alert", {"bold": True, "color": RED})], "Incubator or law-school clinic"],
    ["Human factors, statistics", "Supervisor? [to fill]", "Medium", "Co-author on the paper"],
]
table(s, 0.6, 1.3, 12.1, [2.3, 4.3, 2.0, 3.5], rows, size=13, rowh=0.6)
rect(s, 0.6, 5.65, 5.9, 0.95, fill=LIGHT)
tb(s, 0.75, 5.68, 5.65, 0.9, [[("Backing: ", {"bold": True}), ("founder says CBIT backs the work “if the paper has enough strength” (not in writing). Ethics body: [to confirm].", {})]], size=13, anchor=MSO_ANCHOR.MIDDLE)
rect(s, 6.8, 5.65, 5.9, 0.95, fill=WHITE, line=RED, lw=1.5)
tb(s, 6.95, 5.68, 5.65, 0.9, [[("IP risk: ", {"bold": True, "color": RED}), ("CBIT's IPR policy says software built with CBIT resources stays with CBIT. Building on own laptop until settled in writing.", {})]], size=13, anchor=MSO_ANCHOR.MIDDLE)

# =================================================================== SLIDE 12: ask
s = new_slide(
    "The ask: CBIT support, then about ₹10 lakh",
    tags=("ESTIMATE", "TO FILL"),
    sources="Sources: docs/business_plan.md §12; finance/model.xlsx (Base). Which PRAYAS version is open and its limits: UNVERIFIED (nidhi.dst.gov.in/prayas2-0).",
    notes=(f"Order matters. Step one, now, is whatever CBIT's startup cell offers: I do not yet know its name or what it offers, so it is marked to confirm; this is my week-one task. Step two is a prototype grant of about 10 lakh rupees through a NIDHI-PRAYAS centre, either CIE at IIIT Hyderabad or i-TIC at IIT Hyderabad, plus incubation. That figure is an estimate: PRAYAS 1.0 lists up to 10 lakh and DST's newer pages mention up to 20 lakh; which version is open and whether a solo student can apply are unverified, and I will fit the ask to the scheme's limits. "
           f"Step three, later: the Startup India Seed Fund, only after incorporation and a paying pilot. No angel round until at least one operator pays. My own money in this is zero. "
           f"The one-line ask: 10 lakh rupees and incubation to build and run a pilot of no-hardware ambulance operations software with one Hyderabad operator, and to publish an evaluation of a privacy-preserving give-way alert. "
           f"The chart shows where Base-case money goes over 24 months in the model. The model's peak funding need without grants is about {lakh(sv('Peak funding need', 1))} in Base, which is why 10 lakh is plausible, but note the founder stipend is the largest line and may not be an allowed cost: to check with the centre. "
           f"Research output: a paper on alert latency and message design, which is also CBIT's condition for backing. Do not claim the alert is novel, that any operator has committed, or that any model number is measured."))
rows = [
    [[("Step 1: now", {"bold": True, "color": WHITE})], "CBIT startup cell support. Name and offer: [to confirm]"],
    [[("Step 2", {"bold": True, "color": WHITE})], "About ₹10 lakh prototype grant (NIDHI-PRAYAS via CIE at IIIT-H or i-TIC at IIT-H) plus incubation. ESTIMATE; fit to scheme limits"],
    [[("Step 3: later", {"bold": True, "color": WHITE})], "Startup India Seed Fund, after incorporation and a paying pilot. No angel round until an operator pays"],
]
for i, (a, b) in enumerate(rows):
    y = 1.4 + i * 1.12
    r_ = rect(s, 0.6, y, 1.55, 1.0, fill=NAVY if i < 2 else GREY)
    tb(s, 0.65, y, 1.45, 1.0, [a], size=15, anchor=MSO_ANCHOR.MIDDLE, align=PP_ALIGN.CENTER)
    rect(s, 2.15, y, 4.35, 1.0, fill=LIGHT)
    tb(s, 2.25, y, 4.2, 1.0, [b], size=13, anchor=MSO_ANCHOR.MIDDLE)
rect(s, 0.6, 4.8, 5.9, 1.75, fill=WHITE, line=RED, lw=2)
tb(s, 0.75, 4.83, 5.65, 1.7, [
    ("In one line", {"bold": True, "size": 13, "color": RED}),
    ("₹10 lakh and incubation to build and run a pilot of no-hardware ambulance operations software with one Hyderabad operator, and to publish an evaluation of a privacy-preserving give-way alert.", {"size": 14}),
    ("Own money: ₹0.", {"size": 14, "bold": True}),
], spacing=3)
# use of funds chart: Base totals by category
tot = lambda k: B[k][0] or 0
cats = [
    ("Founder stipend", tot("Founder stipend (needs a grant)")),
    ("Engineer (from M19)", tot("Engineer")),
    ("Pilot and research", tot("Pilot and research costs")),
    ("Cloud and hosting", tot("Cloud, per active ambulance") + tot("Fixed hosting and tools")),
    ("Legal, CA, insurance, incorporation", tot("Legal, CA, insurance (monthly)") + tot("Incorporation and first legal (one-off)")),
    ("Travel, tools, fees, phones", tot("Travel, data, tools, misc") + tot("Payment and bank fees") + tot("Crew phones for new ambulances")),
]
cats = [c for c in cats if c[1] > 0]
cd3 = CategoryChartData()
cd3.categories = [c[0] for c in cats][::-1]
cd3.add_series("₹ lakh", [round(c[1] / 1e5, 2) for c in cats][::-1])
gf3 = s.shapes.add_chart(XL_CHART_TYPE.BAR_CLUSTERED, Inches(6.75), Inches(1.35), Inches(6.0), Inches(5.2), cd3)
c3 = gf3.chart
c3.has_title = True
c3.chart_title.text_frame.text = f"Base-case costs, M1-M24 (₹ lakh; total {sum(c[1] for c in cats) / 1e5:.1f})"
tp = c3.chart_title.text_frame.paragraphs[0]
tp.runs[0].font.size = Pt(14)
tp.runs[0].font.bold = True
tp.runs[0].font.name = FONT
tp.runs[0].font.color.rgb = NAVY
c3.has_legend = False
c3.font.size = Pt(12)
c3.font.name = FONT
c3.value_axis.major_gridlines.format.line.color.rgb = MID
c3.value_axis.tick_labels.number_format = "0.0"
c3.value_axis.tick_labels.number_format_is_linked = False
c3.value_axis.format.line.fill.background()
pl = c3.plots[0]
pl.gap_width = 45
pl.has_data_labels = True
pl.data_labels.number_format = "0.0"
pl.data_labels.number_format_is_linked = False
pl.data_labels.font.size = Pt(12)
pl.data_labels.font.bold = True
pl.series[0].format.fill.solid()
pl.series[0].format.fill.fore_color.rgb = BLUE

prs.save("pitch/deck.pptx")

# ------------------------------------------------------------------ notes file
with open("pitch/deck_notes.md", "w") as f:
    f.write("# Speaker notes for pitch/deck.pptx\n\n")
    f.write("Draft, December 2026. These notes are also inside the .pptx (Notes view). Labels: **FACT** (linked), **ESTIMATE**, **OPINION**, `[to fill]`. "
            "Nothing here is traction: there are no customers, pilots, letters of intent or quotes. No novelty or patent claim is made. Not legal advice.\n\n")
    f.write("Deck order follows [docs/pitch_outline.md](../docs/pitch_outline.md) Part A, with one added slide (8, financial outlook from the model) and the team and ask split into slides 11 and 12.\n\n")
    f.write("Audience: for a **grant panel** stress slides 2, 5, 10, 11 and 12 (public good, research, honest plan). For an **angel**, stress 4, 7, 8 and 10; do not pitch angels until at least one operator pays (OPINION in the outline).\n\n")
    for i, (t, n) in enumerate(NOTES, 1):
        f.write(f"## Slide {i}: {t}\n\n{n}\n\n")
    f.write("""## Questions a panel will likely ask

1. **"Why would an operator pay when GPS trackers are cheap?"** Interview evidence: [to fill]. The report, not the dot on the map, is the product. If interviews show trackers are good enough, kill criterion K1 applies and I stop the business and keep the paper.
2. **"Why won't RED.Health just build this?"** It probably can. We target operators it does not serve, and offer it the alert as a research partnership.
3. **"Who is liable if a driver crashes after an alert?"** "If safe" wording, fail silent, never "move right"; the alert is opt-in and not part of the business pilot; lawyer review is pending; insurance: [to fill]. A 2024 FIR in Budaun named a Google Maps manager after a crash (per earlier research), so this is a real risk.
4. **"Can a student finish an M.Tech and do this?"** Third semester, mostly project work; 10-12 hours a week budgeted, with buffer weeks and written kill criteria (hours still [to confirm]).
5. **"Is it legal to use a phone while driving for this?"** Open: legal check L1 on the 2020 proviso to reg. 37(1) is due in week 7. Audio first; screens only on fixed car phones; two-wheeler handlebar screen only if L1 passes.
6. **"You have no Android experience. How will you build it?"** Web crew app first for the business pilot; the native driver app only for the alert and paper, later, with a peer review; a 1.5-2x slip is already planned.
7. **"Your model says break-even is late. Why should we fund it?"** Because the first-year question is whether operators pay, and the grant buys the time to find out; the model shows a peak funding need of about ₹6.5 lakh (Base, estimate) before revenue covers costs, and every gate has a pre-agreed stop rule.

## Discrepancies between source documents (decide before sending)

- **Free pilot length:** [pitch_outline.md](../docs/pitch_outline.md) says a free 90-day pilot; [execution_plan.md](../docs/execution_plan.md) §2 changes it to 30 days free, then a paid founding price. The deck and one-pager use the execution plan (it says it wins where dates differ). The model's Conservative case uses 90 days.
- **Gate dates:** the outline mentions "10+ interviews by 25 Jan 2027" (business_plan week 9); the execution plan has gates G1/G2/G3 at weeks 4/8/12. Slide 10 shows both.
- **Stage wording:** "demo stage" means the browser alert simulation (`alert_sim/demo.html`) and plans only; the crew app, dispatch map and reports are not yet built `[to confirm status]`.

## Sources used on the slides

- MV Act s.194E: https://indiankanoon.org/doc/132499746/ ; Driving Regulations 2017 reg. 27(5): https://indiankanoon.org/doc/21177923/
- DPDP Rules (PIB): https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf (main-duty date partly secondary)
- RED.Health Series B: https://yourstory.com/2024/05/redhealth-raises-usd-20m-in-series-b-funding-led-by-jungle-ventures
- Waze emergency alerts: https://support.google.com/waze/answer/14716475?hl=en
- Competitors and other sources: see [docs/business_plan.md](../docs/business_plan.md) §8 and §12
- CBIT IPR policy: https://cbit.ac.in/wp-content/uploads/2020/11/CBIT-IPR-Policy-Upload.pdf
- Financial figures: [finance/model.xlsx](../finance/model.xlsx), [finance/model_summary.md](../finance/model_summary.md)
""")
print("ok", len(prs.slides))
