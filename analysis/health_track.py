"""10Alytics Health Track: the analysis behind HatuaCare.

Same method as the Wind Turbine project: look at the data, explore one column, then each
column against the outcome, then several together, prepare the data, build a simple model
on a time-based split, and turn it into recommendations. Every chart is saved to
analysis/charts/ with the synthetic-data footer the brief asks for.

    python analysis/health_track.py          # writes charts/*.png and results.json
"""

from __future__ import annotations

import json
import os
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

HERE = Path(__file__).parent
DATA = Path(os.environ.get("HEALTH_DATA_DIR", HERE / "data"))
CHARTS = HERE / "charts"
FOOTER = "Synthetic data: 10Alytics Health Track scenario (32 countries, 2018-2024). Not real-world figures."

# HatuaCare colours (no green)
INK, INK2, AMBER, RED, GREY, SKY = "#3730A3", "#818CF8", "#D97706", "#DC2626", "#9CA3AF", "#0EA5E9"
PHASE_COLOURS = {"Pre-Pandemic": "#EEF0FF", "Acute Pandemic": "#FDE2E2", "Recovery": "#FEF3C7", "Post-Pandemic": "#F3F4F6"}
NORDIC_DE = ["Sweden", "Norway", "Denmark", "Finland", "Germany"]

plt.rcParams.update({
    "figure.dpi": 110, "savefig.dpi": 160, "font.size": 10, "axes.spines.top": False, "axes.spines.right": False,
    "axes.titleweight": "bold", "axes.titlesize": 12, "axes.grid": True, "grid.alpha": 0.25,
})


# ---------------------------------------------------------------- loading
def _read(name: str) -> pd.DataFrame:
    for n in (name, f"fact_{name}"):
        p = DATA / f"{n}.csv"
        if p.exists():
            return pd.read_csv(p, encoding="utf-8-sig")
    raise FileNotFoundError(f"Put {name}.csv in {DATA}")


def load() -> dict[str, pd.DataFrame]:
    country, date, system = _read("country"), _read("date"), _read("health_system")
    perf, work = _read("health_performance"), _read("workforce")
    for c in ("is_oecd_member", "is_eu_member"):
        country[c] = country[c].astype(str).str.upper().eq("TRUE")
    perf = perf.merge(date[["date_id", "year", "quarter", "year_quarter", "pandemic_phase"]], on="date_id") \
               .merge(country[["country_id", "country_name", "who_region", "income_group", "is_eu_member"]], on="country_id")
    work = work.merge(country[["country_id", "country_name", "who_region", "income_group", "is_eu_member"]], on="country_id")
    return {"country": country, "date": date, "system": system, "perf": perf, "work": work}


def by_country(df: pd.DataFrame, keys: list[str], col: str) -> pd.DataFrame:
    """Region values → one value per country (simple mean of its regions)."""
    return df.groupby(["country_name", *keys], as_index=False)[col].mean()


def save(fig, name: str) -> str:
    fig.text(0.01, 0.005, FOOTER, fontsize=7, color="#6B7280", ha="left", va="bottom")
    fig.tight_layout(rect=(0, 0.03, 1, 1))
    CHARTS.mkdir(exist_ok=True)
    path = CHARTS / f"{name}.png"
    fig.savefig(path, bbox_inches="tight")
    plt.close(fig)
    return f"charts/{name}.png"


def shade_phases(ax, quarters: list[str], phases: list[str]):
    start = 0
    for i in range(1, len(quarters) + 1):
        if i == len(quarters) or phases[i] != phases[start]:
            ax.axvspan(start - 0.5, i - 0.5, color=PHASE_COLOURS.get(phases[start], "#fff"), zorder=0, lw=0)
            ax.text((start + i - 1) / 2, 0.97, phases[start], transform=ax.get_xaxis_transform(), ha="center",
                    va="top", fontsize=8, color="#4B5563", fontweight="bold")
            start = i


# ---------------------------------------------------------------- overview
def overview(d) -> dict:
    p, w = d["perf"], d["work"]
    return {
        "perf_rows": len(p), "work_rows": len(w), "countries": d["country"].shape[0], "regions": d["system"].shape[0],
        "quarters": d["date"].shape[0],
        "perf_missing": int(p.isna().sum().sum()), "work_missing": int(w.isna().sum().sum()),
        "perf_duplicates": int(p.duplicated(subset=["system_id", "date_id"]).sum()),
        "work_duplicates": int(w.duplicated(subset=["system_id", "survey_year"]).sum()),
    }


# ---------------------------------------------------------------- univariate
UNI = [("icu_occupancy_pct", "ICU occupancy (%)"), ("ed_4hr_pct", "ED seen within 4 hours (%)"),
       ("elective_wait_weeks", "Elective wait (weeks)"), ("health_spend_per_capita_usd", "Health spend per person (USD)")]


def u1_distributions(d) -> dict:
    p = d["perf"]
    fig, axes = plt.subplots(2, 2, figsize=(10, 6.5))
    out = {}
    for ax, (col, label) in zip(axes.flat, UNI):
        ax.hist(p[col].dropna(), bins=40, color=INK2, edgecolor="white")
        med = p[col].median()
        ax.axvline(med, color=INK, ls="--", lw=1.5)
        ax.set_title(label)
        ax.text(med, ax.get_ylim()[1] * 0.92, f" median {med:,.1f}", color=INK, fontsize=9)
        out[col] = {"median": round(float(med), 1), "min": round(float(p[col].min()), 1), "max": round(float(p[col].max()), 1)}
    fig.suptitle("One column at a time: key performance measures, all regions and quarters", fontweight="bold")
    out["chart"] = save(fig, "u1_distributions")
    return out


def u2_workforce(d) -> dict:
    w = d["work"]
    fig, axes = plt.subplots(1, 3, figsize=(11, 3.6))
    out = {}
    for ax, (col, label, colr) in zip(axes, [("nurses_per_1000", "Nurses per 1,000 people", INK2),
                                             ("vacancy_rate_pct", "Vacant posts (%)", AMBER),
                                             ("burnout_index", "Burnout index (0-100)", RED)]):
        ax.hist(w[col].dropna(), bins=35, color=colr, edgecolor="white", alpha=0.85)
        ax.set_title(label)
        out[col] = {"median": round(float(w[col].median()), 1)}
    fig.suptitle("One column at a time: the staff survey, every region and year", fontweight="bold")
    out["chart"] = save(fig, "u2_workforce")
    return out


# ---------------------------------------------------------------- the pandemic shock
def _quarterly(d, col: str) -> pd.DataFrame:
    c = by_country(d["perf"], ["date_id", "year_quarter", "pandemic_phase"], col)
    return c.groupby(["date_id", "year_quarter", "pandemic_phase"], as_index=False)[col].mean().sort_values("date_id")


def b1_icu_shock(d) -> dict:
    c = by_country(d["perf"], ["pandemic_phase"], "icu_occupancy_pct")
    t = c.pivot(index="country_name", columns="pandemic_phase", values="icu_occupancy_pct")
    t["change"] = t["Acute Pandemic"] - t["Pre-Pandemic"]
    t = t.sort_values("change")
    fig, ax = plt.subplots(figsize=(9, 8))
    y = np.arange(len(t))
    ax.hlines(y, t["Pre-Pandemic"], t["Acute Pandemic"], color=GREY, lw=2)
    ax.scatter(t["Pre-Pandemic"], y, color=INK2, s=40, label="Before (2018 Q1-2020 Q1)", zorder=3)
    ax.scatter(t["Acute Pandemic"], y, color=RED, s=40, label="Acute pandemic (2020 Q2-2021 Q3)", zorder=3)
    ax.set_yticks(y, t.index, fontsize=8)
    ax.set_xlabel("Average ICU occupancy (%)")
    ax.set_title("ICU occupancy rose in every country during the acute pandemic")
    ax.legend(loc="lower right", fontsize=8)
    pre, acute = c[c.pandemic_phase == "Pre-Pandemic"].icu_occupancy_pct.mean(), c[c.pandemic_phase == "Acute Pandemic"].icu_occupancy_pct.mean()
    return {"pre": round(pre, 1), "acute": round(acute, 1), "change": round(acute - pre, 1),
            "rose_in": int((t.change > 0).sum()), "biggest": t.index[-1], "biggest_change": round(float(t.change.iloc[-1]), 1),
            "smallest": t.index[0], "smallest_change": round(float(t.change.iloc[0]), 1), "chart": save(fig, "b1_icu_shock")}


def b2_ed_quarterly(d) -> dict:
    q = _quarterly(d, "ed_4hr_pct")
    fig, ax = plt.subplots(figsize=(11, 4.2))
    shade_phases(ax, q.year_quarter.tolist(), q.pandemic_phase.tolist())
    ax.plot(range(len(q)), q.ed_4hr_pct, color=INK, lw=2.5, marker="o", ms=4)
    low = q.loc[q.ed_4hr_pct.idxmin()]
    i = q.index.get_loc(q.ed_4hr_pct.idxmin())
    ax.annotate(f"Lowest: {low.ed_4hr_pct:.1f}% in {low.year_quarter}", (i, low.ed_4hr_pct), (i + 2, low.ed_4hr_pct + 1.5),
                arrowprops={"arrowstyle": "->", "color": RED}, color=RED, fontweight="bold", fontsize=9)
    ax.set_xticks(range(len(q)), q.year_quarter, rotation=90, fontsize=8)
    ax.set_ylabel("Seen within 4 hours (%)")
    ax.set_title("Emergency departments fell furthest after the acute phase, not during it")
    pre = q[q.pandemic_phase == "Pre-Pandemic"].ed_4hr_pct.mean()
    return {"pre_avg": round(pre, 1), "lowest": round(float(low.ed_4hr_pct), 1), "lowest_quarter": low.year_quarter,
            "lowest_phase": low.pandemic_phase, "last": round(float(q.ed_4hr_pct.iloc[-1]), 1),
            "last_quarter": q.year_quarter.iloc[-1], "chart": save(fig, "b2_ed_quarterly")}


def b3_respiratory(d) -> dict:
    q = _quarterly(d, "respiratory_illness_pct")
    base = q[q.pandemic_phase == "Pre-Pandemic"].respiratory_illness_pct.mean()
    fig, ax = plt.subplots(figsize=(11, 4.2))
    shade_phases(ax, q.year_quarter.tolist(), q.pandemic_phase.tolist())
    ax.plot(range(len(q)), q.respiratory_illness_pct, color=INK, lw=2.5, marker="o", ms=4)
    ax.axhline(base, color=GREY, ls="--")
    ax.text(0, base, f"  pre-pandemic average {base:.2f}%", va="bottom", fontsize=8, color="#4B5563")
    peak = q.loc[q.respiratory_illness_pct.idxmax()]
    after = q[(q.date_id > peak.date_id) & (q.respiratory_illness_pct <= base * 1.01)]
    back = after.year_quarter.iloc[0] if len(after) else "not yet"
    ax.set_xticks(range(len(q)), q.year_quarter, rotation=90, fontsize=8)
    ax.set_ylabel("Population with a respiratory consultation (%)")
    ax.set_title(f"Recorded respiratory illness peaked in {peak.year_quarter} and was back to normal by {back}")
    return {"base": round(base, 2), "peak": round(float(peak.respiratory_illness_pct), 2), "peak_quarter": peak.year_quarter,
            "back_quarter": back, "chart": save(fig, "b3_respiratory")}


# ---------------------------------------------------------------- the elective backlog
def b4_elective_2019_2021(d) -> dict:
    c = by_country(d["perf"][d["perf"].year.isin([2019, 2021])], ["year"], "elective_wait_weeks")
    t = c.pivot(index="country_name", columns="year", values="elective_wait_weeks")
    t["change"] = t[2021] - t[2019]
    t = t.sort_values("change")
    med = t.change.median()
    similar = int(((t.change - med).abs() <= 1).sum())
    fig, ax = plt.subplots(figsize=(9, 8))
    colours = [RED if v > med + 1 else INK2 if v < med - 1 else INK for v in t.change]
    ax.barh(t.index, t.change, color=colours)
    ax.axvline(med, color=GREY, ls="--")
    ax.text(med, len(t) - 0.5, f" median +{med:.1f} weeks", fontsize=8, color="#4B5563")
    ax.set_xlabel("Change in median elective wait, 2019 to 2021 (weeks)")
    ax.tick_params(axis="y", labelsize=8)
    ax.set_title(f"Waits grew everywhere; {similar} of {len(t)} countries moved within 1 week of the median")
    a2019 = c[c.year == 2019].elective_wait_weeks.mean()
    a2021 = c[c.year == 2021].elective_wait_weeks.mean()
    return {"y2019": round(a2019, 1), "y2021": round(a2021, 1), "median_change": round(med, 1), "similar": similar,
            "n": len(t), "most": t.index[-1], "most_change": round(float(t.change.iloc[-1]), 1),
            "least": t.index[0], "least_change": round(float(t.change.iloc[0]), 1), "chart": save(fig, "b4_elective_2019_2021")}


def b5_nordic_recovery(d) -> dict:
    p = d["perf"][(d["perf"].year >= 2021) & d["perf"].country_name.isin(NORDIC_DE)]
    c = by_country(p, ["date_id", "year_quarter"], "elective_wait_weeks").sort_values("date_id")
    base = by_country(d["perf"][(d["perf"].year == 2019) & d["perf"].country_name.isin(NORDIC_DE)], [], "elective_wait_weeks")
    fig, ax = plt.subplots(figsize=(11, 4.5))
    cols = [INK, INK2, SKY, AMBER, RED]
    out = {}
    for colr, name in zip(cols, NORDIC_DE):
        s = c[c.country_name == name]
        ax.plot(s.year_quarter, s.elective_wait_weeks, marker="o", ms=3, lw=2, color=colr, label=name)
        b = float(base[base.country_name == name].elective_wait_weeks.iloc[0])
        back = s[s.elective_wait_weeks <= b * 1.05]
        out[name] = {"peak": round(float(s.elective_wait_weeks.max()), 1), "last": round(float(s.elective_wait_weeks.iloc[-1]), 1),
                     "y2019": round(b, 1), "back_by": back.year_quarter.iloc[0] if len(back) else "not yet"}
    ax.tick_params(axis="x", rotation=90, labelsize=8)
    ax.set_ylabel("Median elective wait (weeks)")
    ax.legend(ncol=5, fontsize=8, loc="upper right")
    ax.set_title("Sweden, Norway, Denmark, Finland and Germany: elective waits after 2021, quarter by quarter")
    out["chart"] = save(fig, "b5_nordic_recovery")
    return out


def _uk_vs_eu_yearly(d, frame: str, col: str, year_col: str = "year") -> pd.DataFrame:
    df = d[frame]
    c = df.groupby(["country_name", "is_eu_member", year_col], as_index=False)[col].mean()
    uk = c[c.country_name == "United Kingdom"].set_index(year_col)[col].rename("UK")
    eu = c[c.is_eu_member].groupby(year_col)[col].mean().rename("EU members (mean of 10)")
    return pd.concat([uk, eu], axis=1)


def b6_uk_vs_eu_waits(d) -> dict:
    t = _uk_vs_eu_yearly(d, "perf", "elective_wait_weeks")
    fig, ax = plt.subplots(figsize=(9, 4))
    ax.plot(t.index, t["UK"], marker="o", lw=2.5, color=RED, label="United Kingdom")
    ax.plot(t.index, t.iloc[:, 1], marker="o", lw=2.5, color=INK, label="EU members (mean of 10)")
    ax.axhline(t.loc[2019, "UK"], color=RED, ls=":", lw=1)
    ax.text(t.index.min(), t.loc[2019, "UK"], " UK 2019 level", fontsize=8, color=RED, va="bottom")
    ax.set_ylabel("Median elective wait (weeks)")
    ax.legend(fontsize=8)
    ax.set_title("The UK's waits stayed high while the EU members came back down")
    return {"uk_2019": round(float(t.loc[2019, "UK"]), 1), "uk_2024": round(float(t.loc[t.index.max(), "UK"]), 1),
            "eu_2019": round(float(t.loc[2019].iloc[1]), 1), "eu_2024": round(float(t.loc[t.index.max()].iloc[1]), 1),
            "uk_peak": round(float(t["UK"].max()), 1), "uk_peak_year": int(t["UK"].idxmax()),
            "table": t.round(1).reset_index().to_dict("records"), "chart": save(fig, "b6_uk_vs_eu_waits")}


def b7_spend(d) -> dict:
    t = _uk_vs_eu_yearly(d, "perf", "health_spend_per_capita_usd")
    fig, ax = plt.subplots(figsize=(9, 4))
    x = np.arange(len(t))
    ax.bar(x - 0.2, t["UK"], 0.4, color=RED, label="United Kingdom")
    ax.bar(x + 0.2, t.iloc[:, 1], 0.4, color=INK, label="EU members (mean of 10)")
    ax.set_xticks(x, t.index)
    ax.set_ylabel("Health spend per person (USD a year)")
    ax.legend(fontsize=8)
    uk, eu = t["UK"].mean(), t.iloc[:, 1].mean()
    ax.set_title(f"Spend per person: UK ${uk:,.0f} vs EU members ${eu:,.0f} on average, 2018-2024")
    return {"uk_avg": round(uk), "eu_avg": round(eu), "gap_pct": round((uk / eu - 1) * 100, 1),
            "table": t.round(0).reset_index().to_dict("records"), "chart": save(fig, "b7_spend")}


# ---------------------------------------------------------------- the workforce under strain
def w1_burnout_years(d) -> dict:
    c = d["work"].groupby(["country_name", "survey_year"], as_index=False).burnout_index.mean()
    y = c.groupby("survey_year").burnout_index.mean()
    fig, ax = plt.subplots(figsize=(9, 4))
    ax.bar(y.index, y.values, color=[RED if v == y.max() else INK2 for v in y.values])
    for k, v in y.items():
        ax.text(k, v + 0.3, f"{v:.1f}", ha="center", fontsize=9)
    ax.set_ylabel("Burnout index (0-100), mean of countries")
    ax.set_title(f"Staff burnout peaked in {int(y.idxmax())}")
    ax.set_ylim(0, y.max() * 1.15)
    return {"peak_year": int(y.idxmax()), "peak": round(float(y.max()), 1), "first": round(float(y.iloc[0]), 1),
            "last": round(float(y.iloc[-1]), 1), "chart": save(fig, "w1_burnout_years")}


def w2_vacancy_vs_burnout(d) -> dict:
    w = d["work"].dropna(subset=["vacancy_rate_pct", "burnout_index"])
    r = float(np.corrcoef(w.vacancy_rate_pct, w.burnout_index)[0, 1])
    slope, intercept = np.polyfit(w.vacancy_rate_pct, w.burnout_index, 1)
    fig, ax = plt.subplots(figsize=(8, 5))
    ax.scatter(w.vacancy_rate_pct, w.burnout_index, s=8, alpha=0.35, color=INK2)
    xs = np.linspace(w.vacancy_rate_pct.min(), w.vacancy_rate_pct.max(), 50)
    ax.plot(xs, slope * xs + intercept, color=RED, lw=2)
    ax.set_xlabel("Vacant posts (%)")
    ax.set_ylabel("Burnout index (0-100)")
    ax.set_title(f"More empty posts, more burnout (r = {r:.2f}, every region and survey year)")
    return {"r": round(r, 2), "slope": round(float(slope), 2), "n": len(w), "chart": save(fig, "w2_vacancy_vs_burnout")}


def w3_uk_vs_eu_vacancy(d) -> dict:
    t = _uk_vs_eu_yearly(d, "work", "vacancy_rate_pct", "survey_year")
    fig, ax = plt.subplots(figsize=(9, 4))
    ax.plot(t.index, t["UK"], marker="o", lw=2.5, color=RED, label="United Kingdom")
    ax.plot(t.index, t.iloc[:, 1], marker="o", lw=2.5, color=INK, label="EU members (mean of 10)")
    ax.set_ylabel("Vacant posts (%)")
    ax.legend(fontsize=8)
    ax.set_title("UK vacancy rates against the EU members, by survey year")
    return {"uk_avg": round(float(t["UK"].mean()), 1), "eu_avg": round(float(t.iloc[:, 1].mean()), 1),
            "uk_last": round(float(t["UK"].iloc[-1]), 1), "eu_last": round(float(t.iloc[-1, 1]), 1),
            "chart": save(fig, "w3_uk_vs_eu_vacancy")}


def w4_burnout_after_2022(d) -> dict:
    w = d["work"]
    c = w[w.income_group == "High income"].groupby(["country_name", "survey_year"], as_index=False).burnout_index.mean()
    uk = c[c.country_name == "United Kingdom"].set_index("survey_year").burnout_index
    oth = c[c.country_name != "United Kingdom"].groupby("survey_year").burnout_index.mean()
    fig, ax = plt.subplots(figsize=(9, 4))
    ax.plot(uk.index, uk.values, marker="o", lw=2.5, color=RED, label="United Kingdom")
    ax.plot(oth.index, oth.values, marker="o", lw=2.5, color=INK, label="Other high-income countries (18)")
    ax.axvspan(2022, uk.index.max(), color="#EEF0FF", zorder=0)
    ax.text(2022.05, ax.get_ylim()[1] * 0.98, "after 2022", va="top", fontsize=8)
    ax.set_ylabel("Burnout index (0-100)")
    ax.legend(fontsize=8)
    uk_ch, oth_ch = float(uk.iloc[-1] - uk.loc[2022]), float(oth.iloc[-1] - oth.loc[2022])
    ax.set_title(f"After 2022 burnout changed by {uk_ch:+.1f} in the UK and {oth_ch:+.1f} elsewhere")
    return {"uk_change": round(uk_ch, 1), "others_change": round(oth_ch, 1), "uk_2022": round(float(uk.loc[2022]), 1),
            "uk_last": round(float(uk.iloc[-1]), 1), "chart": save(fig, "w4_burnout_after_2022")}


# ---------------------------------------------------------------- long-running disease trends
def _trend(d, col: str, group: str, label: str, name: str, title: str, keep: list[str] | None = None) -> dict:
    c = d["perf"].groupby(["country_name", group, "year"], as_index=False)[col].mean()
    g = c.groupby([group, "year"], as_index=False)[col].mean()
    if keep:
        g = g[g[group].isin(keep)]
    fig, ax = plt.subplots(figsize=(9, 4.3))
    out = {}
    for colr, (k, s) in zip([INK, RED, AMBER, SKY, INK2, GREY], g.groupby(group)):
        ax.plot(s.year, s[col], marker="o", lw=2, color=colr, label=k)
        first, last = float(s[col].iloc[0]), float(s[col].iloc[-1])
        out[k] = {"first": round(first, 2), "last": round(last, 2), "change_pct": round((last / first - 1) * 100, 1)}
    ax.set_ylabel(label)
    ax.legend(fontsize=8, ncol=2)
    ax.set_title(title)
    out["chart"] = save(fig, name)
    return out


def t1_cvd(d):
    return _trend(d, "cardiovascular_prevalence_pct", "who_region", "Recorded cardiovascular disease (%)", "t1_cvd",
                  "Recorded cardiovascular disease by WHO region (crude, all ages)")


def t2_diabetes(d):
    return _trend(d, "diabetes_prevalence_pct", "who_region", "Diabetes, adults 20-79 (%, age-adjusted)", "t2_diabetes",
                  "Recorded diabetes by WHO region")


def t3_cancer(d):
    return _trend(d, "cancer_incidence_per_100k", "income_group", "New cancer diagnoses per 100,000 a year", "t3_cancer",
                  "Recorded cancer: high-income vs low-income countries", keep=["High income", "Low income"])


# ---------------------------------------------------------------- several columns together
CORR_COLS = {"respiratory_illness_pct": "Respiratory illness", "doctors_per_1000": "Doctors /1000",
             "icu_occupancy_pct": "ICU occupancy", "ed_4hr_pct": "ED within 4h", "elective_wait_weeks": "Elective wait",
             "readmission_30d_pct": "Readmission 30d", "avg_length_of_stay_days": "Length of stay",
             "beds_per_1000": "Beds /1000", "health_spend_per_capita_usd": "Spend /person", "nurses_per_1000": "Nurses /1000",
             "vacancy_rate_pct": "Vacancies", "burnout_index": "Burnout"}


def joined(d) -> pd.DataFrame:
    """Each region-quarter with that region's staff survey for the same year."""
    w = d["work"][["system_id", "survey_year", "doctors_per_1000", "nurses_per_1000", "vacancy_rate_pct", "burnout_index"]]
    return d["perf"].merge(w, left_on=["system_id", "year"], right_on=["system_id", "survey_year"], how="left")


def m1_correlation(d) -> dict:
    j = joined(d)
    keep = [k for k in CORR_COLS if k not in ("respiratory_illness_pct", "doctors_per_1000")]
    c = j[keep].rename(columns=CORR_COLS).corr()
    fig, ax = plt.subplots(figsize=(8.5, 7))
    im = ax.imshow(c, cmap="RdBu_r", vmin=-1, vmax=1)
    ax.set_xticks(range(len(c)), c.columns, rotation=45, ha="right", fontsize=8)
    ax.set_yticks(range(len(c)), c.columns, fontsize=8)
    for i in range(len(c)):
        for k in range(len(c)):
            ax.text(k, i, f"{c.iloc[i, k]:.2f}", ha="center", va="center", fontsize=7,
                    color="white" if abs(c.iloc[i, k]) > 0.6 else "#111827")
    fig.colorbar(im, ax=ax, shrink=0.8)
    ax.grid(False)
    ax.set_title("How the measures move together (region-quarters with that year's staff survey)")
    ed = c["ED within 4h"].drop("ED within 4h").sort_values()
    return {"ed_most_negative": ed.index[0], "ed_most_negative_r": round(float(ed.iloc[0]), 2),
            "ed_most_positive": ed.index[-1], "ed_most_positive_r": round(float(ed.iloc[-1]), 2),
            "chart": save(fig, "m1_correlation")}


def k1_kenya(d) -> dict:
    w = d["work"]
    c = w.groupby(["country_name", "who_region", "survey_year"], as_index=False)[["nurses_per_1000", "vacancy_rate_pct", "burnout_index"]].mean()
    ken = c[c.country_name == "Kenya"].set_index("survey_year")
    afr = c[(c.who_region == "African Region") & (c.country_name != "Kenya")].groupby("survey_year")[["nurses_per_1000", "vacancy_rate_pct", "burnout_index"]].mean()
    hi = d["work"][d["work"].income_group == "High income"].groupby("survey_year")[["nurses_per_1000"]].mean()
    fig, axes = plt.subplots(1, 3, figsize=(12, 3.8))
    for ax, col, label in zip(axes, ["nurses_per_1000", "vacancy_rate_pct", "burnout_index"],
                              ["Nurses per 1,000 people", "Vacant posts (%)", "Burnout index"]):
        ax.plot(ken.index, ken[col], marker="o", lw=2.5, color=RED, label="Kenya")
        ax.plot(afr.index, afr[col], marker="o", lw=2, color=INK, label="Rest of African Region")
        if col == "nurses_per_1000":
            ax.plot(hi.index, hi[col], marker="o", lw=1.5, color=GREY, ls="--", label="High-income mean")
        ax.set_title(label)
        ax.tick_params(axis="x", rotation=45)
    axes[0].legend(fontsize=7)
    fig.suptitle("Kenya's nurses: few, stretched and tired (why HatuaCare starts with nurse time)", fontweight="bold")
    return {"nurses": round(float(ken.nurses_per_1000.mean()), 2), "nurses_high_income": round(float(hi.nurses_per_1000.mean()), 2),
            "vacancy": round(float(ken.vacancy_rate_pct.mean()), 1), "burnout_last": round(float(ken.burnout_index.iloc[-1]), 1),
            "burnout_africa_last": round(float(afr.burnout_index.iloc[-1]), 1), "chart": save(fig, "k1_kenya")}


# ---------------------------------------------------------------- a simple model (as in the Wind Turbine project)
FEATURES = ["icu_occupancy_pct", "elective_wait_weeks", "respiratory_illness_pct", "readmission_30d_pct",
            "avg_length_of_stay_days", "beds_per_1000", "health_spend_per_capita_usd", "nurses_per_1000",
            "doctors_per_1000", "vacancy_rate_pct", "burnout_index"]
ED_TARGET = 70.0  # a quarter "under pressure" sees fewer than 70% of ED patients within 4 hours


def model(d) -> dict:
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.inspection import permutation_importance
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import confusion_matrix, precision_score, recall_score
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler
    from sklearn.tree import DecisionTreeClassifier

    j = joined(d).dropna(subset=["ed_4hr_pct"]).copy()
    j["under_pressure"] = (j.ed_4hr_pct < ED_TARGET).astype(int)
    train, val, test = j[j.year <= 2022], j[j.year == 2023], j[j.year == 2024]
    med = train[FEATURES].median()  # fill gaps with the training median, as in the turbine project
    X = {k: v[FEATURES].fillna(med) for k, v in {"train": train, "val": val, "test": test}.items()}
    y = {"train": train.under_pressure, "val": val.under_pressure, "test": test.under_pressure}
    cands = {
        "Logistic regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000, class_weight="balanced")),
        "Decision tree": DecisionTreeClassifier(max_depth=4, class_weight="balanced", random_state=1),
        "Random forest": RandomForestClassifier(n_estimators=300, max_depth=6, class_weight="balanced", random_state=1, n_jobs=-1),
    }
    scores = []
    for name, m in cands.items():
        m.fit(X["train"], y["train"])
        p = m.predict(X["val"])
        scores.append({"model": name, "val_recall": round(recall_score(y["val"], p, zero_division=0), 2),
                       "val_precision": round(precision_score(y["val"], p, zero_division=0), 2)})
    best = max(scores, key=lambda s: (s["val_recall"], s["val_precision"]))["model"]
    m = cands[best]
    m.fit(pd.concat([X["train"], X["val"]]), pd.concat([y["train"], y["val"]]))  # refit on train + validation
    pt = m.predict(X["test"])
    cm = confusion_matrix(y["test"], pt, labels=[0, 1])
    imp = permutation_importance(m, X["test"], y["test"], scoring="recall", n_repeats=8, random_state=1, n_jobs=-1)
    order = np.argsort(imp.importances_mean)[::-1]

    fig, axes = plt.subplots(1, 3, figsize=(13, 4))
    sc = pd.DataFrame(scores)
    axes[0].barh(sc.model, sc.val_recall, color=[INK if n == best else INK2 for n in sc.model])
    axes[0].set_xlim(0, 1)
    axes[0].set_title("Validation recall (2023)")
    for i, v in enumerate(sc.val_recall):
        axes[0].text(v + 0.02, i, f"{v:.2f}", va="center")
    axes[1].imshow(cm, cmap="Purples")
    for (i, k), v in np.ndenumerate(cm):
        axes[1].text(k, i, f"{v:,}", ha="center", va="center", fontsize=12, color="white" if v > cm.max() / 2 else "#111827")
    axes[1].set_xticks([0, 1], ["Predicted OK", "Predicted pressure"])
    axes[1].set_yticks([0, 1], ["Actually OK", "Actually pressure"])
    axes[1].grid(False)
    axes[1].set_title(f"{best} on 2024 (never seen)")
    top = [FEATURES[i] for i in order[:6]][::-1]
    axes[2].barh([CORR_COLS.get(f, f.replace("_", " ")) for f in top], [imp.importances_mean[FEATURES.index(f)] for f in top], color=INK)
    axes[2].set_title("What the model leans on\n(drop in recall when shuffled)")
    fig.suptitle(f"A simple early warning: will a region's ED fall below {ED_TARGET:.0f}% within 4 hours this quarter?", fontweight="bold")
    tn, fp, fn, tp = cm.ravel()
    return {"rows": len(j), "share_under_pressure": round(float(j.under_pressure.mean()) * 100, 1),
            "train_rows": len(train), "val_rows": len(val), "test_rows": len(test), "scores": scores, "best": best,
            "test_recall": round(tp / max(tp + fn, 1), 2), "test_precision": round(tp / max(tp + fp, 1), 2),
            "tp": int(tp), "fn": int(fn), "fp": int(fp), "tn": int(tn),
            "top_features": [CORR_COLS.get(FEATURES[i], FEATURES[i]) for i in order[:3]],
            "top_drop": round(float(imp.importances_mean[order[0]]), 2), "chart": save(fig, "x1_model")}


STEPS = [overview, u1_distributions, u2_workforce, b1_icu_shock, b2_ed_quarterly, b3_respiratory, b4_elective_2019_2021,
         b5_nordic_recovery, b6_uk_vs_eu_waits, b7_spend, w1_burnout_years, w2_vacancy_vs_burnout, w3_uk_vs_eu_vacancy,
         w4_burnout_after_2022, t1_cvd, t2_diabetes, t3_cancer, m1_correlation, k1_kenya, model]


def run_all() -> dict:
    d = load()
    res = {f.__name__: f(d) for f in STEPS}
    (HERE / "results.json").write_text(json.dumps(res, indent=1, default=str), encoding="utf-8")
    return res


if __name__ == "__main__":
    r = run_all()
    print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk != "table"} for k, v in r.items()}, indent=1, default=str)[:6000])
