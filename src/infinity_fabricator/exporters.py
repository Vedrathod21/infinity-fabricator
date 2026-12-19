"""
Export helpers for Infinity Fabricator results.
"""

from __future__ import annotations

import json
from pathlib import Path
from .models import FabricationResult


def export_json(result: FabricationResult, path: Path) -> None:
    path.write_text(result.model_dump_json(indent=2), encoding="utf-8")


def export_markdown(result: FabricationResult, path: Path) -> None:
    d = result.design
    s = result.simulation
    p = result.plan

    lines = [
        f"# {d.title}",
        "",
        f"**Cloud Dynasty — Infinity Fabricator**  ",
        f"*Beyond Boundaries. Beyond Time.*",
        "",
        f"**Design ID:** `{d.design_id}`  ",
        f"**Generated:** {result.generated_at.isoformat()}Z  ",
        f"**Status:** {result.status}",
        "",
        "## Original Idea",
        "",
        f"> {result.idea}",
        "",
        "## Design Summary",
        "",
        f"- **Complexity:** {d.complexity.value}",
        f"- **Overall dimensions (mm):** {d.overall_dimensions_mm}",
        f"- **Estimated print/process time:** {d.estimated_print_time_hours} h",
        f"- **Estimated material cost:** ${d.estimated_total_cost_usd:.2f}",
        "",
        "### Design Notes",
        "",
    ]
    for n in d.design_notes:
        lines.append(f"- {n}")

    lines += ["", "## Components", ""]
    for c in d.components:
        lines.append(f"### {c.name}")
        lines.append(f"- Description: {c.description}")
        lines.append(f"- Material: {c.material.value}")
        lines.append(f"- Process: {c.process.value}")
        lines.append(f"- Dimensions (mm): {c.dimensions_mm}")
        lines.append(f"- Quantity: {c.quantity}")
        lines.append(f"- Assembly order: {c.assembly_order}")
        lines.append("")

    lines += [
        "## Simulation Insights",
        "",
        f"- Structural integrity score: **{s.structural_integrity_score:.2f}**",
        f"- Thermal risk: {s.thermal_risk}",
        f"- Simulation confidence: {s.simulation_confidence:.2f}",
        "",
    ]
    if s.stress_hotspots:
        lines.append("### Stress Hotspots")
        for h in s.stress_hotspots:
            lines.append(f"- {h}")
        lines.append("")
    lines.append("### Recommendations")
    for r in s.recommendations:
        lines.append(f"- {r}")

    lines += ["", "## Manufacturing Plan", "", "### Materials"]
    for m in p.materials:
        lines.append(
            f"- **{m.material.value}**: {m.quantity_grams} g ≈ ${m.estimated_cost_usd:.2f} ({m.supplier_hint})"
        )

    lines += ["", "### Process Sequence"]
    for step in p.process_sequence:
        lines.append(f"- {step}")

    lines += ["", "### G-code / Slice Hints"]
    for g in p.gcode_hints:
        lines.append(f"- {g}")

    lines += ["", "### Robotic Guidance"]
    for r in p.robotic_instructions:
        lines.append(f"- {r}")

    lines += ["", "### Safety"]
    for snote in p.safety_notes:
        lines.append(f"- {snote}")

    lines += ["", "### Quality Checks"]
    for q in p.quality_checks:
        lines.append(f"- {q}")

    lines += [
        "",
        "---",
        "",
        f"**Total estimated cost:** ${p.estimated_total_cost_usd:.2f}  ",
        f"**Total estimated time:** {p.estimated_total_time_hours} h",
        "",
        "*This is a generative prototype package produced by Infinity Fabricator. "
        "It does not constitute certified engineering, safety, or manufacturing approval.*",
        "",
        "**Cloud Dynasty** · Built on Vision. United by Purpose. Defined by Infinity.",
    ]

    path.write_text("\n".join(lines), encoding="utf-8")


def export_manufacturing_summary(result: FabricationResult, path: Path) -> None:
    lines = [
        "INFINITY FABRICATOR — MANUFACTURING SUMMARY",
        "Cloud Dynasty | Beyond Boundaries. Beyond Time.",
        "=" * 60,
        f"Design ID : {result.design.design_id}",
        f"Title     : {result.design.title}",
        f"Idea      : {result.idea}",
        "",
        "MATERIALS",
        "-" * 40,
    ]
    for m in result.plan.materials:
        lines.append(
            f"  {m.material.value:15} {m.quantity_grams:8.1f} g   ${m.estimated_cost_usd:7.2f}"
        )
    lines += [
        "",
        f"TOTAL COST (approx): ${result.plan.estimated_total_cost_usd:.2f}",
        f"TOTAL TIME (approx): {result.plan.estimated_total_time_hours:.1f} h",
        "",
        "PROCESS SEQUENCE",
        "-" * 40,
    ]
    for step in result.plan.process_sequence:
        lines.append(f"  {step}")
    lines += ["", "SAFETY NOTES"]
    for s in result.plan.safety_notes:
        lines.append(f"  • {s}")
    lines += [
        "",
        "END OF SUMMARY",
        "Professional engineering validation required before production.",
    ]
    path.write_text("\n".join(lines), encoding="utf-8")
