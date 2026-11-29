"""HatuaCare as OpenJarvis tools, so a nurse can just talk to Jarvis.

    jarvis voice            # or the desktop app's mic button
    "Jarvis, chart bed 4: BP 150 over 100, pulse 112, temp 38.6"

Jarvis calls `hatuacare_chart`, reads the structured entry and any warnings
back (with its TTS voice), and only calls `hatuacare_approve` after the nurse
says yes. Load it with:

    import hatuacare.jarvis_tool   # registers the tools
    Jarvis().ask("...", tools=["hatuacare_chart", "hatuacare_approve", "hatuacare_handover"])
"""

from __future__ import annotations

import json
from typing import Any

from openjarvis.core.registry import ToolRegistry
from openjarvis.core.types import ToolResult
from openjarvis.tools._stubs import BaseTool, ToolSpec

from . import store
from .extract import extract
from .reports import sbar_handover

_PENDING: dict[str, dict] = {}


def _readback(row: dict) -> str:
    said = [f"{k}={v}" for k, v in row.items()
            if v not in (None, "", []) and k not in ("transcript", "recorded_at", "flags", "notes")]
    out = "Heard: " + ", ".join(said)
    if row.get("flags"):
        out += ". WARNING: " + row["flags"]
    return out + ". Say 'approve' to save, or correct me."


@ToolRegistry.register("hatuacare_chart")
class HatuaChartTool(BaseTool):
    tool_id = "hatuacare_chart"
    is_local = True

    @property
    def spec(self) -> ToolSpec:
        return ToolSpec(
            name="hatuacare_chart",
            description=("Turn a nurse's spoken note (English/Kiswahili) into a structured Kardex entry with "
                         "vitals and early-warning flags. Does NOT save: read the result back to the nurse and "
                         "call hatuacare_approve only after she confirms."),
            parameters={"type": "object", "properties": {
                "transcript": {"type": "string", "description": "What the nurse said, word for word."},
                "ward": {"type": "string", "description": "Ward name, if known."}},
                "required": ["transcript"]},
            category="health",
        )

    def execute(self, **params: Any) -> ToolResult:
        row = extract(params.get("transcript", ""), ward=params.get("ward", "")).to_row()
        key = row["recorded_at"] + "|" + row.get("bed", "")
        _PENDING[key] = row
        return ToolResult(tool_name="hatuacare_chart", content=_readback(row) + f" [draft_id={key}]",
                          metadata={"draft_id": key, "row": row})


@ToolRegistry.register("hatuacare_approve")
class HatuaApproveTool(BaseTool):
    tool_id = "hatuacare_approve"
    is_local = True

    @property
    def spec(self) -> ToolSpec:
        return ToolSpec(
            name="hatuacare_approve",
            description="Save a draft Kardex entry after the nurse has explicitly approved it.",
            parameters={"type": "object", "properties": {
                "draft_id": {"type": "string"},
                "corrections": {"type": "object", "description": "Fields the nurse corrected, e.g. {\"pulse_bpm\": 92}"}},
                "required": ["draft_id"]},
            category="health",
            requires_confirmation=True,
        )

    def execute(self, **params: Any) -> ToolResult:
        row = _PENDING.pop(params.get("draft_id", ""), None)
        if row is None:
            return ToolResult(tool_name="hatuacare_approve", content="No such draft. Chart it again.", success=False)
        row.update(params.get("corrections") or {})
        res = store.approve(row)
        return ToolResult(tool_name="hatuacare_approve", content="Saved. " + json.dumps(res))


@ToolRegistry.register("hatuacare_handover")
class HatuaHandoverTool(BaseTool):
    tool_id = "hatuacare_handover"
    is_local = True

    @property
    def spec(self) -> ToolSpec:
        return ToolSpec(name="hatuacare_handover",
                        description="Read out the SBAR shift handover, flagged patients first.",
                        parameters={"type": "object", "properties": {}}, category="health")

    def execute(self, **params: Any) -> ToolResult:
        cards = sbar_handover(store.read_local())
        if not cards:
            return ToolResult(tool_name="hatuacare_handover", content="No approved notes yet.")
        lines = [f"Bed {c['bed']}: {c['situation']}. {c['assessment']}. {c['recommendation']}." for c in cards]
        return ToolResult(tool_name="hatuacare_handover", content="\n".join(lines))
