"""Builds Health_Track_Analysis.ipynb in the Wind Turbine low-code style:
a short explanation before every step and a "Used for / What it shows / Hence" note after every chart.
The notes are filled from results.json, so the words always match the numbers.

    python analysis/health_track.py && python analysis/build_notebook.py
    jupyter nbconvert --to notebook --execute --inplace analysis/Health_Track_Analysis.ipynb
"""

from __future__ import annotations

import json
from pathlib import Path

import nbformat as nbf

HERE = Path(__file__).parent
R = json.loads((HERE / "results.json").read_text(encoding="utf-8"))
cells = []
md = lambda s: cells.append(nbf.v4.new_markdown_cell(s.strip()))  # noqa: E731
code = lambda s: cells.append(nbf.v4.new_code_cell(s.strip()))  # noqa: E731


def note(used: str, shows: str, hence: str):
    md(f"**Used for:** {used}\n\n**What it shows:** {shows}\n\n**Hence:** {hence}")


def step(title: str, intro: str, fn: str, used: str, shows: str, hence: str):
    md(f"## {title}\n{intro}")
    code(f"r = {fn}(d)\nshow(r)")
    note(used, shows, hence)


o, u1, u2 = R["overview"], R["u1_distributions"], R["u2_workforce"]
b1, b2, b3, b4, b5, b6, b7 = (R[k] for k in ["b1_icu_shock", "b2_ed_quarterly", "b3_respiratory", "b4_elective_2019_2021",
                                            "b5_nordic_recovery", "b6_uk_vs_eu_waits", "b7_spend"])
w1, w2, w3, w4 = (R[k] for k in ["w1_burnout_years", "w2_vacancy_vs_burnout", "w3_uk_vs_eu_vacancy", "w4_burnout_after_2022"])
t1, t2, t3, m1, k1, x = (R[k] for k in ["t1_cvd", "t2_diabetes", "t3_cancer", "m1_correlation", "k1_kenya", "model"])


def trend_words(t: dict) -> str:
    parts = [f"{k} {v['first']} → {v['last']} ({v['change_pct']:+.1f}%)" for k, v in t.items() if k != "chart"]
    return "; ".join(parts)


md("""
# **Problem Definition**

## What is the problem?
A regional health authority wants to serve more patients with the staff, beds and money it already has. It needs
evidence on how health systems in 32 countries absorbed the pandemic shock, who recovered, and where the strain sits now.

## What are we trying to find out?
1. How hard the pandemic hit acute care (ICU, emergency departments, respiratory illness), and when.
2. How big the elective backlog got, and who cleared it.
3. How UK spending and staffing compare with the EU members.
4. How strained the workforce is, and whether empty posts and burnout go together.
5. Which long-running disease trends are real and which are about what gets recorded.
6. Whether a simple model can warn a region a quarter ahead that its emergency department is about to slip.

## How this notebook works
It follows the same method as the Wind Turbine project: look at the data, explore one column at a time, then each
column against time and groups, then several together, prepare the data, build a simple model on a time-based split,
and finish with recommendations. After every chart there is a short note: what it was **used for**, **what it shows**,
and **hence** what follows.

> The data is **synthetic**. It was simulated for the 10Alytics challenge. Every chart carries that footer, and none of
> these numbers should be quoted as real-world evidence.
""")

md("""
## **Data Dictionary**
| Table | One row per | Rows |
| --- | --- | --- |
| `country` | country (WHO region, income group, EU / OECD membership) | 32 |
| `date` | calendar quarter, with the pandemic phase | 28 |
| `health_system` | fictional region inside a country | 212 |
| `fact_health_performance` | region and quarter: beds, ICU, ED, waits, mortality, disease, spend | 5,936 |
| `workforce` | region and survey year: doctors, nurses, vacancies, burnout | 1,484 |

Pandemic phases: Pre-Pandemic (2018 Q1-2020 Q1), Acute Pandemic (2020 Q2-2021 Q3), Recovery (2021 Q4-2022 Q4),
Post-Pandemic (2023 Q1-2024 Q4).

**How countries are averaged:** a country's value is the simple mean of its regions; a group value (all countries, EU
members, a WHO region) is the simple mean of its countries. Every country counts once, whatever its size.
""")

md("# **Importing the Necessary Libraries**")
code("""
import pandas as pd
from IPython.display import Image, display
from health_track import *   # the chart functions live in health_track.py, next to this notebook

def show(r):
    if isinstance(r, dict) and "chart" in r:
        display(Image(filename=r["chart"]))
    small = {k: v for k, v in r.items() if k not in ("chart", "table")} if isinstance(r, dict) else r
    display(pd.Series(small, dtype=object).to_frame("value"))
""")

md("# **Loading the Data**\nThe five CSV files sit in `analysis/data/`. Loading joins each fact row to its quarter and its country.")
code("d = load()\nd['perf'].head()")

md("# **Data Overview**\nBefore any chart, we check the size of the tables, gaps and repeated rows.")
code("show(overview(d))")
note("Checking the data is complete before trusting any chart.",
     f"{o['perf_rows']:,} performance rows ({o['regions']} regions × {o['quarters']} quarters) and {o['work_rows']:,} staff-survey rows "
     f"across {o['countries']} countries. Missing cells: {o['perf_missing']} in performance, {o['work_missing']} in the survey. "
     f"Repeated region-quarters: {o['perf_duplicates']}; repeated region-years: {o['work_duplicates']}.",
     "The tables are complete enough to analyse as they are; any gaps are filled only for the model, with the training median.")

md("# **Exploratory Data Analysis**\n## Univariate analysis: one column at a time")
step("Key performance measures", "Histograms show where most values sit and whether there are odd shapes.", "u1_distributions",
     "Seeing the normal range of each measure.",
     f"Median ICU occupancy is {u1['icu_occupancy_pct']['median']}%, median ED 4-hour performance {u1['ed_4hr_pct']['median']}%, "
     f"median elective wait {u1['elective_wait_weeks']['median']} weeks. Spend per person runs from ${u1['health_spend_per_capita_usd']['min']:,.0f} "
     f"to ${u1['health_spend_per_capita_usd']['max']:,.0f}, so it has a very long tail.",
     "Spend has to be compared within similar countries; one global average would hide the low-income systems.")
step("The staff survey", "The same view for the workforce columns.", "u2_workforce",
     "Seeing how many nurses there are and how stretched they are.",
     f"Median nurses per 1,000 people is {u2['nurses_per_1000']['median']}, median vacancy rate {u2['vacancy_rate_pct']['median']}%, "
     f"median burnout {u2['burnout_index']['median']} out of 100.",
     "Nurse numbers split into two groups (rich and poor countries), so nurse time is scarcest exactly where HatuaCare is aimed.")

md("## Bivariate analysis: each measure against time and groups\n### The pandemic shock in acute care")
step("ICU occupancy before vs during the acute pandemic", "Each country's average before the pandemic against its acute-phase average.",
     "b1_icu_shock", "Measuring the size of the ICU shock, country by country.",
     f"Across countries ICU occupancy went from {b1['pre']}% to {b1['acute']}% ({b1['change']:+.1f} points). It rose in {b1['rose_in']} of 32 countries. "
     f"The biggest rise was {b1['biggest']} ({b1['biggest_change']:+.1f}), the smallest {b1['smallest']} ({b1['smallest_change']:+.1f}).",
     "Every system ran its intensive care closer to full; the gap between countries is about how much spare room they had before.")
step("Emergency department 4-hour performance, quarter by quarter", "The line is the mean of the 32 countries; colours mark the phases.",
     "b2_ed_quarterly", "Finding when emergency care was under the most pressure.",
     f"Before the pandemic about {b2['pre_avg']}% of patients were seen within 4 hours. The lowest point was {b2['lowest']}% in "
     f"{b2['lowest_quarter']} ({b2['lowest_phase']}). By {b2['last_quarter']} it was {b2['last']}%.",
     "The worst emergency-care pressure came after the acute phase, when the backlog and tired staff met normal demand, and it has not fully recovered.")
step("Recorded respiratory illness through the phases", "Share of people with a respiratory consultation, against the pre-pandemic average.",
     "b3_respiratory", "Checking whether respiratory illness explains the ED pressure.",
     f"It rose from a baseline of {b3['base']}% to a peak of {b3['peak']}% in {b3['peak_quarter']}, and was back near the baseline by {b3['back_quarter']}.",
     "Respiratory illness went back to normal well before emergency departments did, so the lasting strain is about capacity, not infection.")

md("### The elective backlog and who recovered")
step("Elective waits in 2019 and 2021", "Each country's change in median wait.", "b4_elective_2019_2021",
     "Sizing the backlog and checking whether countries moved alike.",
     f"The country average rose from {b4['y2019']} to {b4['y2021']} weeks; the median country added {b4['median_change']} weeks, and "
     f"{b4['similar']} of {b4['n']} countries moved within 1 week of that. Largest rise: {b4['most']} ({b4['most_change']:+.1f}); smallest: {b4['least']} ({b4['least_change']:+.1f}).",
     f"The shock was not even: rises ran from {b4['least_change']} to {b4['most_change']} weeks. Recovery then split the countries further.")
nordic = "; ".join(f"{k}: peak {v['peak']}, now {v['last']} weeks (2019: {v['y2019']}), back to 2019 level by {v['back_by']}"
                   for k, v in b5.items() if k != "chart")
step("Sweden, Norway, Denmark, Finland and Germany after 2021", "Quarterly waits for the five countries the brief names.",
     "b5_nordic_recovery", "Seeing who cleared the backlog and how fast.", nordic + ".",
     "These systems show the backlog can be cleared within the period; their recovery is the benchmark.")
step("The United Kingdom against the EU members", "Yearly waits, with the UK's own 2019 level as a dotted line.", "b6_uk_vs_eu_waits",
     "Comparing the UK with its neighbours and with itself.",
     f"UK waits went from {b6['uk_2019']} weeks in 2019 to a peak of {b6['uk_peak']} in {b6['uk_peak_year']}, and were {b6['uk_2024']} in 2024. "
     f"The EU members went from {b6['eu_2019']} to {b6['eu_2024']}.",
     "The UK did not recover like its neighbours; the backlog is a UK problem now, not a pandemic one.")

md("### Health spending")
step("Spend per person: UK vs EU members", "Yearly bars and the whole-period average.", "b7_spend",
     "Testing whether the UK's slower recovery is about money.",
     f"Over 2018-2024 the UK averaged ${b7['uk_avg']:,} per person and the EU members ${b7['eu_avg']:,} ({b7['gap_pct']:+.1f}%).",
     "The UK has less money per person and, as the next charts show, more empty posts: both go with its slower recovery. This shows they travel together, not that one causes the other.")

md("### The workforce under strain")
step("Burnout, year by year", "Mean of countries for each survey year.", "w1_burnout_years",
     "Finding when staff were most exhausted.",
     f"Burnout went from {w1['first']} to a peak of {w1['peak']} in {w1['peak_year']}, and was {w1['last']} in the last survey.",
     "Staff are still more tired than before the pandemic; anything that gives nurses time back is worth doing.")
step("UK vacancy rates against the EU members", "Funded posts that are empty, by survey year.", "w3_uk_vs_eu_vacancy",
     "Comparing how short-staffed the UK is.",
     f"The UK averaged {w3['uk_avg']}% vacant posts against {w3['eu_avg']}% for the EU members; in the last survey {w3['uk_last']}% vs {w3['eu_last']}%.",
     "Empty posts are a big part of the UK story.")
step("Burnout after 2022: UK vs other high-income countries", "From the 2022 survey on.", "w4_burnout_after_2022",
     "Checking who is recovering from burnout.",
     f"From 2022 to the last survey burnout changed by {w4['uk_change']:+.1f} in the UK ({w4['uk_2022']} → {w4['uk_last']}) and by "
     f"{w4['others_change']:+.1f} in the other high-income countries.",
     "Where burnout stays high, retention falls and vacancies grow: the two feed each other (next section).")

md("### Long-running disease trends")
step("Cardiovascular disease by WHO region", "Recorded prevalence, crude for all ages.", "t1_cvd",
     "Separating slow trends from the pandemic.", trend_words(t1) + ".",
     "This rate is not age-standardised, so regions with older people show more; the trend is slow and not pandemic-driven.")
step("Diabetes by WHO region", "Age-adjusted for adults 20-79.", "t2_diabetes",
     "A trend that population age can't explain.", trend_words(t2) + ".",
     "Because this one is age-adjusted, a rise here is a real rise in disease, not ageing.")
step("Cancer: high-income vs low-income countries", "Recorded new diagnoses per 100,000 a year.", "t3_cancer",
     "Comparing recorded cancer across income groups.", trend_words(t3) + ".",
     "\"Recorded\" matters: low-income countries diagnose and register fewer cancers, so the gap is partly about screening and records, not only about how much cancer there is.")

md("## Multivariate analysis: several columns together")
step("Vacancies against burnout", "Every region in every survey year.", "w2_vacancy_vs_burnout",
     "Testing whether empty posts and burnout go together.",
     f"They do: r = {w2['r']} across {w2['n']:,} region-years; each extra point of vacancy goes with about {w2['slope']} more burnout points.",
     "Fewer people doing the same work burn out; cutting avoidable work for the people already there is the fastest lever.")
step("How the measures move together", "Correlation between performance and staff measures.", "m1_correlation",
     "Seeing which measures travel together.",
     f"ED 4-hour performance falls most with {m1['ed_most_negative']} (r = {m1['ed_most_negative_r']}) and rises most with {m1['ed_most_positive']} (r = {m1['ed_most_positive_r']}).",
     "Emergency care depends on having the staff: fewer nurses and more empty posts go with slower emergency departments.")
step("Kenya's nurses", "Kenya against the rest of the African Region and the high-income mean.", "k1_kenya",
     "Linking the analysis to the ward HatuaCare is built for.",
     f"Kenya has {k1['nurses']} nurses per 1,000 people against {k1['nurses_high_income']} in high-income countries, with {k1['vacancy']}% of posts empty. "
     f"Its last burnout score was {k1['burnout_last']} (rest of the African Region {k1['burnout_africa_last']}).",
     "With so few nurses, every hour of paperwork is an hour of care lost; this is why HatuaCare starts with nurse time.")

md(f"""
# **Data Preprocessing**
- **Joining:** each region-quarter gets that region's staff survey for the same year (the survey happens in Q4).
- **Missing values:** filled with the training median, only for the model.
- **Target:** a region-quarter is *under pressure* when fewer than {70}% of ED patients are seen within 4 hours. {x['share_under_pressure']}% of region-quarters are.
- **Time-based split, not random:** train 2018-2022 ({x['train_rows']:,} rows), validation 2023 ({x['val_rows']:,}), test 2024 ({x['test_rows']:,}).
  A random split would let the model see the same region's neighbouring quarters and look better than it is.
""")

md("# **Model Building**\nThree simple models, judged on **recall** (the share of pressured quarters caught), because a missed warning costs more than an extra check.")
code("r = model(d)\nshow(r)\npd.DataFrame(r['scores'])")
note("Checking whether a region could be warned before its ED slips.",
     f"On validation (2023) the best model was the {x['best']}. Refitted on 2018-2023 and tested on 2024, which it had never seen, it caught "
     f"{x['tp']} of {x['tp'] + x['fn']} pressured region-quarters (recall {x['test_recall']}) with {x['fp']} false alarms (precision {x['test_precision']}). "
     f"It leans most on {', '.join(x['top_features'])}.",
     "A simple warning built from data a ward already has is useful as a to-check list, not as a verdict.")

md(f"""
# **Actionable Insights and Recommendations**
1. **Free the beds you already have.** The model leans most on beds, nurses and spend, and ED performance moves with empty posts and nurse numbers. Discharging patients who are ready on
   time is the cheapest capacity there is. HatuaCare flags every patient "ready to go home" who is still in a bed.
2. **Give nurses their time back.** Burnout peaked in {w1['peak_year']} and is still above 2018; vacancies and burnout move
   together (r = {w2['r']}). Speaking the Kardex instead of writing it targets the 2+ hours a day nurses told us they spend on paperwork.
3. **Learn from the systems that recovered.** The Nordic countries and Germany cleared their backlog; the UK, with lower spend per person and more empty posts, did not.
4. **Stop buying what the ward already has, and stop losing what expires.** The dataset has no supply columns, so this part is answered
   at ward level by HatuaCare's stock tab: days left, "too much: don't order", transfers between wards, expiring batches and the carbon from burning waste.
5. **Warn early.** A simple model gives a quarter-ahead list of regions likely to slip; review it with the bed and staffing numbers, don't act on it blindly.

**Caveats:** the data is synthetic; country values are simple means of regions; crude rates (CVD, cancer, mortality) are not age-standardised;
the model is a screening aid trained on one simulated scenario.
""")

md("""
# **Method Notes**
| Number | Measure | Filter / period | How |
| --- | --- | --- | --- |
| ICU change | `icu_occupancy_pct` | Pre-Pandemic vs Acute Pandemic | country mean of regions, then mean of countries |
| ED lowest quarter | `ed_4hr_pct` | every quarter | mean of 32 country values per quarter |
| Respiratory back to normal | `respiratory_illness_pct` | after the peak | first quarter within 1% of the pre-pandemic mean |
| Elective change | `elective_wait_weeks` | 2019 vs 2021 | per country; "similar" = within 1 week of the median change |
| UK vs EU | waits, spend, vacancies | yearly | UK vs simple mean of the 10 EU members |
| Burnout peak | `burnout_index` | survey years 2018-2024 | mean of country means |
| Vacancy vs burnout | both | every region and survey year | Pearson r and a straight-line fit |
| Model | ED below 70% | train ≤2022, validate 2023, test 2024 | recall, precision, permutation importance on recall |
""")

nb = nbf.v4.new_notebook(cells=cells, metadata={"kernelspec": {"name": "python3", "display_name": "Python 3", "language": "python"}})
nbf.write(nb, HERE / "Health_Track_Analysis.ipynb")
print("wrote", len(cells), "cells")
