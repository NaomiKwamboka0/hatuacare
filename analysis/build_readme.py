"""Writes analysis/README.md from results.json so every number on the page matches the charts.

    python analysis/health_track.py && python analysis/build_readme.py
"""

from __future__ import annotations

import json
from pathlib import Path

HERE = Path(__file__).parent
R = json.loads((HERE / "results.json").read_text(encoding="utf-8"))
b1, b2, b3, b4, b5, b6, b7 = (R[k] for k in ["b1_icu_shock", "b2_ed_quarterly", "b3_respiratory", "b4_elective_2019_2021",
                                            "b5_nordic_recovery", "b6_uk_vs_eu_waits", "b7_spend"])
w1, w2, w3, w4 = (R[k] for k in ["w1_burnout_years", "w2_vacancy_vs_burnout", "w3_uk_vs_eu_vacancy", "w4_burnout_after_2022"])
t1, t2, t3, m1, k1, x, o = (R[k] for k in ["t1_cvd", "t2_diabetes", "t3_cancer", "m1_correlation", "k1_kenya", "model", "overview"])


def img(r, alt):
    return f"![{alt}]({r['chart']})"


def trend(t):
    return "; ".join(f"{k}: {v['first']} to {v['last']} ({v['change_pct']:+.1f}%)" for k, v in t.items() if k != "chart")


nordic = "\n".join(f"| {k} | {v['y2019']} | {v['peak']} | {v['last']} | {v['back_by']} |" for k, v in b5.items() if k != "chart")

page = f"""# Health Track analysis

This is the data side of HatuaCare. It answers the 10Alytics Health Track questions with the same method as my
[Wind Turbine failure detection](https://github.com/NaomiKwamboka0/Wind_Turbine_failure-Detection-) project: look at the
data, one column at a time, then against time and groups, then several together, prepare it, build a simple model on a
time-based split, and finish with what to do about it.

> **The data is synthetic.** 10Alytics simulated it for the challenge (32 countries, 212 regions, 2018 to 2024). Every
> chart carries that footer. None of these numbers are real-world evidence.

| File | What it is |
| --- | --- |
| [`Health_Track_Analysis.ipynb`](Health_Track_Analysis.ipynb) | The notebook: a short note before each step, and "Used for / What it shows / Hence" after each chart |
| [`health_track.py`](health_track.py) | Every chart and number, as plain functions |
| [`charts/`](charts) | The PNGs below |
| [`results.json`](results.json) | Every number quoted on this page |

Run it: put the five CSVs in `analysis/data/`, then `python analysis/health_track.py && python analysis/build_notebook.py && python analysis/build_readme.py`.

The data: {o['perf_rows']:,} region-quarters and {o['work_rows']:,} staff-survey rows. Missing cells: {o['perf_missing']} and {o['work_missing']}.
A country's value is the plain mean of its regions, and a group's value is the plain mean of its countries.

## 1. The pandemic hit acute care hard, and the emergency department hurt longest

{img(b1, "ICU before and during the acute pandemic")}

ICU occupancy went from {b1['pre']}% to {b1['acute']}% on average and rose in {b1['rose_in']} of 32 countries.
{b1['biggest']} rose most ({b1['biggest_change']:+.1f} points), {b1['smallest']} least ({b1['smallest_change']:+.1f}).

{img(b2, "ED 4-hour performance by quarter")}

About {b2['pre_avg']}% of ED patients were seen within 4 hours before the pandemic. The lowest point was {b2['lowest']}% in
{b2['lowest_quarter']} ({b2['lowest_phase']}). By {b2['last_quarter']} it was {b2['last']}%.

{img(b3, "Respiratory illness by quarter")}

Recorded respiratory illness peaked at {b3['peak']}% in {b3['peak_quarter']} (baseline {b3['base']}%) and was back to normal by
{b3['back_quarter']}. The infection went away well before the ED pressure did, so the lasting problem is capacity.

## 2. Everyone built a backlog; not everyone cleared it

{img(b4, "Elective wait change 2019 to 2021")}

Elective waits went from {b4['y2019']} to {b4['y2021']} weeks. The median country added {b4['median_change']} weeks, and
only {b4['similar']} of {b4['n']} countries moved within one week of that. The shock was far from even: from {b4['least_change']} weeks ({b4['least']}) to {b4['most_change']} ({b4['most']}).

{img(b5, "Nordic countries and Germany after 2021")}

| Country | 2019 wait (weeks) | Peak | Latest | Back to 2019 level by |
| --- | --- | --- | --- | --- |
{nordic}

{img(b6, "UK vs EU elective waits")}

The UK went from {b6['uk_2019']} weeks in 2019 to a peak of {b6['uk_peak']} in {b6['uk_peak_year']} and was at {b6['uk_2024']} in 2024.
The EU members went from {b6['eu_2019']} to {b6['eu_2024']}.

{img(b7, "Spend per person, UK vs EU")}

The UK spent ${b7['uk_avg']:,} per person a year on average against ${b7['eu_avg']:,} for the EU members ({b7['gap_pct']:+.1f}%).
Less money per person and more empty posts (below) go together with the UK's slower recovery; the data shows they travel together, not which one causes it.

## 3. The staff are tired, and empty posts make it worse

{img(w1, "Burnout by year")}

Burnout went from {w1['first']} to a peak of {w1['peak']} in {w1['peak_year']}, and was {w1['last']} in the last survey.

{img(w2, "Vacancies vs burnout")}

Regions with more empty posts have more burnout: r = {w2['r']} across {w2['n']:,} region-years.

{img(w3, "UK vs EU vacancies")}

UK vacancies averaged {w3['uk_avg']}% against {w3['eu_avg']}% for the EU members.

{img(w4, "Burnout after 2022")}

From 2022 on, burnout moved {w4['uk_change']:+.1f} in the UK and {w4['others_change']:+.1f} in the other high-income countries.

{img(k1, "Kenya's nurses")}

Kenya has {k1['nurses']} nurses per 1,000 people against {k1['nurses_high_income']} in high-income countries, with {k1['vacancy']}% of posts
empty. This is the ward HatuaCare is built for: so few nurses that every hour of paperwork is an hour of care lost.

## 4. Slow disease trends

{img(t1, "Cardiovascular disease by WHO region")}

{trend(t1)}. This is a crude rate, so regions with older people show more.

{img(t2, "Diabetes by WHO region")}

{trend(t2)}. Age-adjusted, so a rise here is a real rise.

{img(t3, "Cancer, high vs low income")}

{trend(t3)}. "Recorded" matters: poorer countries screen and register fewer cancers.

## 5. How the measures move together

{img(m1, "Correlation heatmap")}

ED 4-hour performance falls most with {m1['ed_most_negative']} (r = {m1['ed_most_negative_r']}) and rises most with
{m1['ed_most_positive']} (r = {m1['ed_most_positive_r']}).

## 6. A simple early warning

Like the turbine project, the model is judged on **recall**: a missed warning costs more than an extra check. The target is a
region-quarter where fewer than 70% of ED patients are seen within 4 hours ({x['share_under_pressure']}% of rows). The split is by
time, never random: train 2018 to 2022 ({x['train_rows']:,} rows), validate 2023 ({x['val_rows']:,}), test 2024 ({x['test_rows']:,}).

{img(x, "Model results")}

| Model | Recall (2023) | Precision (2023) |
| --- | --- | --- |
""" + "\n".join(f"| {s['model']} | {s['val_recall']} | {s['val_precision']} |" for s in x["scores"]) + f"""

The {x['best']} did best on 2023. Tested on 2024, which it had never seen, it caught {x['tp']} of {x['tp'] + x['fn']} pressured
region-quarters (recall {x['test_recall']}) with {x['fp']} false alarms (precision {x['test_precision']}). It leans most on
{', '.join(x['top_features'])}. Treat it as a list of regions to check, not a verdict.

## What this means for HatuaCare

1. **Free the beds you already have.** The early-warning model leans most on beds per 1,000. HatuaCare flags every patient ready to go home who is still in a bed.
2. **Give nurses their time back.** Burnout and empty posts move together. Speaking the Kardex instead of writing it goes straight at that.
3. **Learn from those who recovered.** The Nordic countries and Germany cleared their backlogs; the UK, with less spend per person and more empty posts, didn't.
4. **Stop buying what the ward already has.** The dataset has no supply columns, so HatuaCare answers this at ward level: days of stock left, "too much, don't order", transfers between wards, expiring batches and the carbon from burning waste.
5. **Warn early.** Use the model's list alongside bed and staffing numbers.

**Caveats:** synthetic data; country values are plain means of regions; CVD, cancer and mortality are crude rates; the model is trained on one simulated scenario.
"""
(HERE / "README.md").write_text(page, encoding="utf-8")
print("README written")
