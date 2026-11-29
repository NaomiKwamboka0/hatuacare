# Health Track analysis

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

The data: 5,936 region-quarters and 1,484 staff-survey rows. Missing cells: 0 and 0.
A country's value is the plain mean of its regions, and a group's value is the plain mean of its countries.

## 1. The pandemic hit acute care hard, and the emergency department hurt longest

![ICU before and during the acute pandemic](charts/b1_icu_shock.png)

ICU occupancy went from 71.2% to 81.3% on average and rose in 32 of 32 countries.
Egypt rose most (+19.9 points), Australia least (+0.5).

![ED 4-hour performance by quarter](charts/b2_ed_quarterly.png)

About 79.6% of ED patients were seen within 4 hours before the pandemic. The lowest point was 62.9% in
2022 Q3 (Recovery). By 2024 Q4 it was 70.5%.

![Respiratory illness by quarter](charts/b3_respiratory.png)

Recorded respiratory illness peaked at 10.96% in 2021 Q1 (baseline 8.68%) and was back to normal by
2023 Q1. The infection went away well before the ED pressure did, so the lasting problem is capacity.

## 2. Everyone built a backlog; not everyone cleared it

![Elective wait change 2019 to 2021](charts/b4_elective_2019_2021.png)

Elective waits went from 9.4 to 17.7 weeks. The median country added 7.8 weeks, and
only 6 of 32 countries moved within one week of that. The shock was far from even: from 1.2 weeks (New Zealand) to 21.6 (France).

![Nordic countries and Germany after 2021](charts/b5_nordic_recovery.png)

| Country | 2019 wait (weeks) | Peak | Latest | Back to 2019 level by |
| --- | --- | --- | --- | --- |
| Sweden | 8.9 | 16.4 | 8.4 | 2022 Q3 |
| Norway | 7.8 | 14.4 | 7.5 | 2023 Q2 |
| Denmark | 8.8 | 16.3 | 8.9 | 2023 Q2 |
| Finland | 8.5 | 13.5 | 8.6 | 2022 Q3 |
| Germany | 8.8 | 24.2 | 9.1 | 2023 Q3 |

![UK vs EU elective waits](charts/b6_uk_vs_eu_waits.png)

The UK went from 7.8 weeks in 2019 to a peak of 15.8 in 2023 and was at 15.5 in 2024.
The EU members went from 8.9 to 11.5.

![Spend per person, UK vs EU](charts/b7_spend.png)

The UK spent $4,781 per person a year on average against $5,537 for the EU members (-13.7%).
Less money per person and more empty posts (below) go together with the UK's slower recovery; the data shows they travel together, not which one causes it.

## 3. The staff are tired, and empty posts make it worse

![Burnout by year](charts/w1_burnout_years.png)

Burnout went from 58.0 to a peak of 72.1 in 2022, and was 63.4 in the last survey.

![Vacancies vs burnout](charts/w2_vacancy_vs_burnout.png)

Regions with more empty posts have more burnout: r = 0.58 across 1,484 region-years.

![UK vs EU vacancies](charts/w3_uk_vs_eu_vacancy.png)

UK vacancies averaged 12.9% against 7.8% for the EU members.

![Burnout after 2022](charts/w4_burnout_after_2022.png)

From 2022 on, burnout moved -4.2 in the UK and -8.8 in the other high-income countries.

![Kenya's nurses](charts/k1_kenya.png)

Kenya has 1.31 nurses per 1,000 people against 11.3 in high-income countries, with 9.8% of posts
empty. This is the ward HatuaCare is built for: so few nurses that every hour of paperwork is an hour of care lost.

## 4. Slow disease trends

![Cardiovascular disease by WHO region](charts/t1_cvd.png)

African Region: 2.59 to 3.43 (+32.4%); Eastern Mediterranean Region: 6.06 to 6.86 (+13.1%); European Region: 10.17 to 11.08 (+8.9%); Region of the Americas: 7.34 to 8.21 (+11.9%); South-East Asia Region: 4.45 to 5.6 (+25.8%); Western Pacific Region: 8.76 to 9.59 (+9.5%). This is a crude rate, so regions with older people show more.

![Diabetes by WHO region](charts/t2_diabetes.png)

African Region: 4.44 to 5.18 (+16.6%); Eastern Mediterranean Region: 20.82 to 21.48 (+3.2%); European Region: 6.45 to 7.14 (+10.8%); Region of the Americas: 11.08 to 11.83 (+6.8%); South-East Asia Region: 9.72 to 10.49 (+7.9%); Western Pacific Region: 7.37 to 8.09 (+9.8%). Age-adjusted, so a rise here is a real rise.

![Cancer, high vs low income](charts/t3_cancer.png)

High income: 664.36 to 688.25 (+3.6%); Low income: 77.14 to 68.45 (-11.3%). "Recorded" matters: poorer countries screen and register fewer cancers.

## 5. How the measures move together

![Correlation heatmap](charts/m1_correlation.png)

ED 4-hour performance falls most with Vacancies (r = -0.41) and rises most with
Nurses /1000 (r = 0.39).

## 6. A simple early warning

Like the turbine project, the model is judged on **recall**: a missed warning costs more than an extra check. The target is a
region-quarter where fewer than 70% of ED patients are seen within 4 hours (30.2% of rows). The split is by
time, never random: train 2018 to 2022 (4,240 rows), validate 2023 (848), test 2024 (848).

![Model results](charts/x1_model.png)

| Model | Recall (2023) | Precision (2023) |
| --- | --- | --- |
| Logistic regression | 0.7 | 0.58 |
| Decision tree | 0.63 | 0.56 |
| Random forest | 0.7 | 0.64 |

The Random forest did best on 2023. Tested on 2024, which it had never seen, it caught 181 of 300 pressured
region-quarters (recall 0.6) with 83 false alarms (precision 0.69). It leans most on
Beds /1000, Nurses /1000, Spend /person. Treat it as a list of regions to check, not a verdict.

## What this means for HatuaCare

1. **Free the beds you already have.** The early-warning model leans most on beds per 1,000. HatuaCare flags every patient ready to go home who is still in a bed.
2. **Give nurses their time back.** Burnout and empty posts move together. Speaking the Kardex instead of writing it goes straight at that.
3. **Learn from those who recovered.** The Nordic countries and Germany cleared their backlogs; the UK, with less spend per person and more empty posts, didn't.
4. **Stop buying what the ward already has.** The dataset has no supply columns, so HatuaCare answers this at ward level: days of stock left, "too much, don't order", transfers between wards, expiring batches and the carbon from burning waste.
5. **Warn early.** Use the model's list alongside bed and staffing numbers.

**Caveats:** synthetic data; country values are plain means of regions; CVD, cancer and mortality are crude rates; the model is trained on one simulated scenario.
