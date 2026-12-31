# Hierarchical Gantt for Qlik Sense

<p align="left">
  <img src="./src/icon.png" alt="Hierarchical Gantt Icon" width="88" />
</p>

A dependency-free, CSP-compliant Gantt chart extension for **Qlik Cloud** and **Qlik Sense On-Premise** featuring up to 3 collapsible hierarchy levels, compact or stacked multi-bar lanes, weighted parent summary bars, completion percentage fills, and continuous zoom/pan from multi-year quarters down to single hours.

![Hierarchical Gantt Preview](./regarden-preview.png)

## Key Features

- **Zero External Dependencies (100% CSP Safe):** Pure modular AMD JavaScript, HTML, CSS, and SVG. No external CDNs, fonts, or third-party charting libraries required—ready for strict Qlik Cloud Content Security Policies out of the box.
- **1 to 3 Collapsible Hierarchy Levels:** Supports flat task lists (1 dimension), Group + Task views (2 dimensions, either as collapsible parent/child rows or single inline stacked rows), or full 3-level trees (`Phase / Group` -> `Task` -> `Resource / Leaf`).
- **Smart Bar Packing:** Choose **Compact** mode to automatically place non-overlapping intervals side by side on the same lane, or **Stacked** mode to dedicate a lane to each bar.
- **Weighted Parent Summary Bars:** Parent rows display aggregated start/end spans and duration-weighted completion percentages.
- **Continuous Adaptive Zoom & Pan:** Drag horizontally or use the mouse wheel (`Ctrl + Wheel` on the chart area, or direct wheel on the calendar header) to zoom smoothly across 5 adaptive calendar scales:
  1. Years & Quarters (`Q1`..`Q4`)
  2. Years & Months
  3. Months & ISO Weeks
  4. Months & Days (1-day or 2-day steps)
  5. Days & Hours (`1h`, `3h`, or `6h` steps)
- **Flexible Date, Duration & Color Parsing:** Reads Qlik serial dates/timestamps, Unix timestamps, ISO (`YYYY-MM-DD`) and European (`DD/MM/YYYY`) strings, decimal durations in **days** or **hours**, `0..1` or `0..100` progress values, and Qlik color expressions (`#RRGGBB`, `#AARRGGBB`, `RGB()`, `ARGB()`, CSS color names, or automatic category palettes).
- **Automatic Hypercube Pagination:** Fetches up to 10,000 rows beyond Qlik's initial 10,000-cell data page.
- **Bilingual Calendar & UI:** Built-in English (`en`) and Italian (`it`) calendar headers and tooltips, plus native support for Qlik image/PDF export and Storytelling snapshots.

---

## Installation

> **Important:** Download the pre-packaged **`qlik-gantt-cloud.zip`** archive from the [**Releases**](../../releases) page rather than GitHub's "Download ZIP" source button, because Qlik requires the `.qext` file at the root of the archive.

### Qlik Cloud
1. Open the **Administration** activity center (Management Console).
2. Go to **Extensions** and click **Add**.
3. Upload `qlik-gantt-cloud.zip`.
4. Open any Qlik Sense app sheet in Edit mode and drag **Hierarchical Gantt** from **Custom objects -> Extensions**.

### Qlik Sense Enterprise on Windows (On-Premise)
1. Open the **Qlik Management Console (QMC)**.
2. Go to **Extensions** -> **Import**.
3. Select `qlik-gantt-cloud.zip` and click **Import**.

### Qlik Sense Desktop
1. Extract `qlik-gantt-cloud.zip` into `Documents\Qlik\Sense\Extensions\qlik-gantt-cloud\`.

---

## Demo Load Script (Quick Start ETL)

Paste the script below (also available in [`demo-load-script.qvs`](./demo-load-script.qvs)) into a new section of the **Data Load Editor** in any blank Qlik Sense app and click **Load data**. It creates two independent demo tables with locale-independent dates/numbers and zero synthetic keys:
1. **`GanttProjectDemo`** — 3-level multi-month project timeline (`Phase` -> `Task` -> `Resource`, including multiple non-overlapping slots on a single resource row).
2. **`GanttHourlyDemo`** — Intra-day operational schedule (`Start Timestamp` + decimal `Duration in hours`).

```qlik
// 1) Daily 3-level project dataset (Phase -> Task -> Resource, plus SlotId for multi-bar rows)
TempProjectRaw:
LOAD * INLINE [
RawSlot, RawPhase, RawTask, RawResource, RawStart, RawDays, RawPct, RawColor
S01, Discovery, Functional Requirements, Marco, 2026-04-01, 10, 100, #3b7ddd
S02, Discovery, Functional Requirements, Marco, 2026-04-13, 3, 100, #3b7ddd
S03, Discovery, Functional Requirements, Claire, 2026-04-06, 10, 100, #3b7ddd
S04, Discovery, Qlik Data Architecture, Liam, 2026-04-15, 14, 100, #0c8599
S05, Discovery, Qlik Data Architecture, Sofia, 2026-04-19, 12, 90, #0c8599
S06, Engineering, QVD Connectors & ETL, Liam, 2026-05-01, 15, 85, #2b9e44
S07, Engineering, QVD Connectors & ETL, Marco, 2026-05-10, 17, 65, #2b9e44
S08, Engineering, Executive Sheets & Gantt, Sofia, 2026-05-15, 20, 60, #099268
S09, Engineering, Executive Sheets & Gantt, Marco, 2026-05-20, 21, 45, #099268
S10, QA & Rollout, UAT Validation, Claire, 2026-06-05, 15, 25, #d9480f
S11, QA & Rollout, Production Deployment, Marco, 2026-06-12, 14, 10, #d9480f
];

GanttProjectDemo:
NoConcatenate
LOAD
    Trim(RawSlot) AS SlotId,
    Trim(RawPhase) AS Phase,
    Trim(RawTask) AS Task,
    Trim(RawResource) AS Resource,
    Date(Date#(Trim(RawStart), 'YYYY-MM-DD'), 'YYYY-MM-DD') AS StartDate,
    Date(Date#(Trim(RawStart), 'YYYY-MM-DD') + Num#(Trim(RawDays), '#0', '.', ',') - 1, 'YYYY-MM-DD') AS EndDate,
    Num(Num#(Trim(RawDays), '#0', '.', ','), '#,##0') AS DurationDays,
    Num(Num#(Trim(RawPct), '#0', '.', ',') / 100, '0%') AS Progress,
    Trim(RawColor) AS BarColor
RESIDENT TempProjectRaw;

DROP TABLE TempProjectRaw;

// 2) Hourly schedule dataset (Start Timestamp + decimal Duration in Hours)
TempHourlyRaw:
LOAD * INLINE [
RawRunId, RawGroup, RawJob, RawOwner, RawStartTs, RawHours, RawPctH, RawColorH
H01, Nightly Window, DWH Ingestion, Liam, 2026-12-30 06:00, 2.5, 100, #0c8599
H02, Nightly Window, DWH Ingestion, Marco, 2026-12-30 07:30, 3.0, 80, #0c8599
H03, Nightly Window, QVD Consolidation, Sofia, 2026-12-30 09:00, 2.5, 45, #0c8599
H04, App Reloads, Sales Model Reload, Liam, 2026-12-30 11:30, 2.0, 30, #7048e8
H05, App Reloads, Cloud Cache Warmup, Marco, 2026-12-30 12:00, 3.0, 20, #7048e8
H06, App Reloads, PDF Report Dispatch, Claire, 2026-12-30 14:00, 1.5, 0, #7048e8
];

GanttHourlyDemo:
NoConcatenate
LOAD
    Trim(RawRunId) AS HourlyRunId,
    Trim(RawGroup) AS HourlyGroup,
    Trim(RawJob) AS HourlyJob,
    Trim(RawOwner) AS HourlyOwner,
    Timestamp(Timestamp#(Trim(RawStartTs), 'YYYY-MM-DD hh:mm'), 'YYYY-MM-DD hh:mm') AS HourlyStart,
    Num(Num#(Trim(RawHours), '#0.0', '.', ','), '#0.0') AS HourlyHours,
    Num(Num#(Trim(RawPctH), '#0', '.', ',') / 100, '0%') AS HourlyProgress,
    Trim(RawColorH) AS HourlyColor
RESIDENT TempHourlyRaw;

DROP TABLE TempHourlyRaw;

TRACE Hierarchical Gantt demo datasets loaded successfully;
```

### Configuring the Demo Chart on a Sheet

- **For the 3-Level Project Gantt (`GanttProjectDemo`):**
  - **Dimensions:** `Phase` (*Level 1*), `Task` (*Level 2*), `Resource` (*Level 3*), `BarColor` (*Bar color*), and optionally `SlotId` (*Extra detail in tooltip* — keeps separate intervals unaggregated so `Marco` shows two side-by-side bars on `Functional Requirements`).
  - **Measures:** `Min(StartDate)` (*Start Date or Timestamp*), `Max(EndDate)` (*End Date or Timestamp*) — or `Sum(DurationDays)` (*Duration in days*) — and `Avg(Progress)` (*Completion percentage*).
- **For the Hourly Schedule Gantt (`GanttHourlyDemo`):**
  - **Dimensions:** `HourlyGroup` (*Level 1*), `HourlyJob` (*Level 2*), `HourlyOwner` (*Level 3*), `HourlyColor` (*Bar color*).
  - **Measures:** `Min(HourlyStart)` (*Start Date or Timestamp*), `Sum(HourlyHours)` (*Duration in hours*), `Avg(HourlyProgress)` (*Completion percentage*).

---

## Data Configuration Reference

Add **1 to 5 Dimensions** and **1 to 6 Measures**. Each field can either be left on **Auto** or assigned an explicit role in its dropdown.

### Dimension Roles (`Gantt role`)

| Role | Description |
| :--- | :--- |
| **Auto** | Automatically maps 1st = Level 1, 2nd = Level 2, 3rd = Level 3, 4th = Color, 5th = Extra tooltip |
| **Level 1 - Phase / Group** | Top-level collapsible summary node |
| **Level 2 - Task / Sub-group** | Second-level collapsible node (with 3 levels) or child row (with 2 levels) |
| **Level 3 - Resource / Leaf** | Leaf row rendering individual bars |
| **Bar color** | Hex (`#3b7ddd`), `RGB()`, `ARGB()`, CSS color name, or text category |
| **Completion percentage** | Task progress (`0..1` or `0..100`) |
| **Extra detail in tooltip** | Additional dimension shown on hover (also useful as a row-grain ID for multiple bars per leaf) |

### Measure Roles (`Measure role`)

| Role | Description |
| :--- | :--- |
| **Auto** | Automatically maps 1st = Start, 2nd = End Date or Duration, 3rd = Progress %, 4th = Color |
| **Start Date or Timestamp** | e.g. `Min(StartDate)` or `Min(HourlyStart)` |
| **End Date or Timestamp** | e.g. `Max(EndDate)` |
| **Duration in days** | Decimal or integer days added to Start, e.g. `Sum(DurationDays)` |
| **Duration in hours** | Decimal or integer hours added to Start, e.g. `Sum(HourlyHours)` |
| **Completion percentage** | e.g. `Avg(Progress)` |
| **Bar color** | Dynamic Qlik color expression, e.g. `If(Avg(Progress)=1, RGB(43,158,68), '#3b7ddd')` |
| **Extra value in tooltip** | Additional KPI shown on hover |

---

## Interaction Controls

- **Toolbar (top-left):** Reset full timeline (`Home`), `Zoom +`, `Zoom -`, `Expand all`, and `Collapse all`.
- **Pan:** Click and drag horizontally on the calendar header or chart canvas (or `Shift + Wheel`).
- **Zoom:** Scroll wheel directly over the calendar header, or `Ctrl + Wheel` over the chart canvas.
- **External Selections:** Clicking bars intentionally does not trigger Qlik selections so users can pan and inspect freely; whenever external sheet filters change the dataset bounds, the timeline automatically reframes the active window.

---

## Local Standalone Preview

Open `preview.html` directly in any browser (no build step or local server required) to test 3-level daily project timelines, hourly schedules, compact vs. stacked packing, bar shapes, and English/Italian localization.

## Author & License

Developed by **Marco Imperiale** and released under the [MIT License](./LICENSE).
