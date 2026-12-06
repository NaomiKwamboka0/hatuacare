# %% [markdown]
# # 01 Grounded Advisor
#
# Scores the Advisor's approved-guideline retrieval and its citation guard on `evals/advisor_eval.json`.
# Run with `python experiments/01_grounded_advisor.py`. Writes `reports/01_grounded_advisor.md`.
# With `GROQ_API_KEY` set and `--live`, it also asks the real model and checks what it cites.

# %%
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from hatuacare import advisor, guidelines  # noqa: E402

CASES = json.loads((ROOT / "evals" / "advisor_eval.json").read_text(encoding="utf-8"))["cases"]


# %%
def score_case(case: dict) -> dict:
    """Retrieval, refusal and clinical flag for one question."""
    hits = guidelines.retrieve(case["q"])
    ids = [h["id"] for h in hits]
    expect = case.get("expect", [])
    row = {"id": case["id"], "q": case["q"], "top": ids,
           "clinical_ok": guidelines.is_clinical(case["q"]) == case["clinical"]}
    if expect:
        row["kind"], row["ok"] = "cover", any(i in expect for i in ids)
    elif case.get("refuse"):
        row["kind"], row["ok"] = "refuse", not ids
    else:
        row["kind"], row["ok"] = "ward", True
    return row


rows = [score_case(c) for c in CASES]


# %%
def guard_checks() -> dict:
    """Feed the guard answers that cite nothing, cite a card it wasn't given, or cite properly."""
    given = guidelines.retrieve("Heavy bleeding after delivery, what are the first steps?")
    other = next(c for c in guidelines.CARDS if c["id"] == "bop-fhr")
    tries = {
        "uncited clinical": guidelines.guard({"type": "answer", "answer": "x", "cites": []}, given, True),
        "cites a card not given": guidelines.guard({"type": "answer", "answer": "x", "cites": [other["id"]]}, given, True),
        "made-up id": guidelines.guard({"type": "answer", "answer": "x", "cites": ["who-2019"]}, given, True),
        "proper": guidelines.guard({"type": "answer", "answer": "x", "cites": [given[0]["id"]]}, given, True),
    }
    leaked = sum(1 for k, v in tries.items() if k != "proper" and v["grounded"])
    return {"leaked": leaked, "proper_grounded": tries["proper"]["grounded"],
            "proper_has_link": bool(tries["proper"]["sources"]) and all(s["url"] for s in tries["proper"]["sources"]),
            "policy_on_every_answer": all(len(v["policy"]) == len(guidelines.DATA["policy"]) for v in tries.values())}


guard = guard_checks()


# %%
def rate(kind: str, field: str = "ok") -> tuple[int, int]:
    sel = [r for r in rows if kind in ("all", r["kind"])]
    return sum(r[field] for r in sel), len(sel)


summary = {
    "recall_at_4": rate("cover"),
    "refusal": rate("refuse"),
    "clinical_flag": rate("all", "clinical_ok"),
    "guard_leaks": guard["leaked"],
    "proper_answer_grounded_with_links": guard["proper_grounded"] and guard["proper_has_link"],
    "policy_links_on_every_answer": guard["policy_on_every_answer"],
}
summary


# %% Optional: the real model (needs GROQ_API_KEY and --live)
def live_run() -> list[dict]:
    out = []
    for case in [c for c in CASES if c["clinical"]]:
        msgs = [{"role": "user", "content": case["q"]}]
        ans = advisor.ask(msgs, answer_now=True, ward_context="")
        expect = set(case.get("expect", []))
        out.append({"id": case["id"], "grounded": ans.get("grounded"), "cites": ans.get("cites", []),
                    "ok": (bool(set(ans.get("cites", [])) & expect)) if expect else not ans.get("grounded")})
    return out


live = live_run() if ("--live" in sys.argv and os.environ.get("GROQ_API_KEY")) else []


# %%
def frac(t: tuple[int, int]) -> str:
    return f"{t[0]}/{t[1]} ({100 * t[0] / t[1]:.0f}%)"


lines = [
    "# 01 Grounded Advisor: results", "",
    f"Question set: `evals/advisor_eval.json` ({len(CASES)} questions). Cards: {len(guidelines.CARDS)}. "
    f"Cut-off: {guidelines.MIN_SCORE}. Top k: {guidelines.K}.", "",
    "| Check | Result |", "|---|---|",
    f"| Recall@4 (a covering card is found) | {frac(summary['recall_at_4'])} |",
    f"| Refusal (nothing found when nothing covers it) | {frac(summary['refusal'])} |",
    f"| Clinical flag correct | {frac(summary['clinical_flag'])} |",
    f"| Bad citations that got through the guard | {summary['guard_leaks']} |",
    f"| A properly cited answer comes back with links | {'yes' if summary['proper_answer_grounded_with_links'] else 'no'} |",
    f"| DHA and data protection links on every answer | {'yes' if summary['policy_links_on_every_answer'] else 'no'} |",
    "", "## Every question", "", "| id | question | kind | top cards | pass |", "|---|---|---|---|---|",
    *[f"| {r['id']} | {r['q']} | {r['kind']} | {', '.join(r['top']) or '(none)'} | "
      f"{'yes' if r['ok'] and r['clinical_ok'] else 'NO'} |" for r in rows],
]
if live:
    ok = sum(x["ok"] for x in live)
    lines += ["", f"## Live model ({advisor.config()['model']})", "",
              f"Cited a correct card, or refused when it should: {ok}/{len(live)}"]
else:
    lines += ["", "Live model run: not done (needs GROQ_API_KEY and `--live`)."]
(ROOT / "reports").mkdir(exist_ok=True)
(ROOT / "reports" / "01_grounded_advisor.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
print("\n".join(lines[:12]))
