"""
Infinity Fabricator CLI
Cloud Dynasty — Beyond Boundaries. Beyond Time.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

import typer
from rich.console import Console
from rich.panel import Panel
from rich.table import Table
from rich.markdown import Markdown

from .core import FabricatorEngine
from .exporters import export_json, export_markdown, export_manufacturing_summary

app = typer.Typer(
    name="fabricator",
    help="INFINITY FABRICATOR — AI That Builds the Physical World | Cloud Dynasty",
    add_completion=False,
)
console = Console()


@app.command()
def fabricate(
    idea: str = typer.Argument(..., help="Natural language description of what to build"),
    name: Optional[str] = typer.Option(None, "--name", "-n", help="Optional design title"),
    output: Optional[Path] = typer.Option(None, "--output", "-o", help="Output directory"),
    json_out: bool = typer.Option(False, "--json", help="Also write JSON result"),
):
    """Convert an idea into a complete fabrication package."""
    console.print(
        Panel.fit(
            "[bold #C8A96B]INFINITY FABRICATOR[/]\n"
            "[dim]Cloud Dynasty · Beyond Boundaries. Beyond Time.[/]",
            border_style="#315D91",
        )
    )

    engine = FabricatorEngine()
    with console.status("[bold cyan]Engineering the idea into reality..."):
        result = engine.fabricate(idea, name=name)

    # Summary table
    table = Table(title="Fabrication Summary", show_header=True, header_style="bold #C8A96B")
    table.add_column("Field", style="cyan")
    table.add_column("Value", style="white")
    table.add_row("Design ID", result.design.design_id)
    table.add_row("Title", result.design.title)
    table.add_row("Complexity", result.design.complexity.value)
    table.add_row("Components", str(len(result.design.components)))
    table.add_row("Est. Cost (USD)", f"${result.plan.estimated_total_cost_usd:.2f}")
    table.add_row("Est. Time (h)", f"{result.plan.estimated_total_time_hours:.1f}")
    table.add_row("Structural Score", f"{result.simulation.structural_integrity_score:.2f}")
    table.add_row("Status", result.status)
    console.print(table)

    console.print("\n[bold]Components[/]")
    for c in result.design.components:
        console.print(
            f"  • {c.name} | {c.material.value} | {c.process.value} | qty={c.quantity}"
        )

    if output:
        output = Path(output)
        output.mkdir(parents=True, exist_ok=True)
        md_path = output / f"{result.design.design_id}_report.md"
        export_markdown(result, md_path)
        console.print(f"\n[green]Markdown report → {md_path}[/]")
        if json_out:
            jpath = output / f"{result.design.design_id}_result.json"
            export_json(result, jpath)
            console.print(f"[green]JSON result → {jpath}[/]")
        summary = output / f"{result.design.design_id}_manufacturing.txt"
        export_manufacturing_summary(result, summary)
        console.print(f"[green]Manufacturing summary → {summary}[/]")

    console.print(
        Panel(
            "[dim]Prototype generative design. Professional engineering validation required before physical production.[/]",
            border_style="#6550A0",
        )
    )


@app.command()
def version():
    """Show version and brand."""
    from . import __version__, __brand__, __tagline__
    console.print(f"[bold #C8A96B]{__brand__}[/] Infinity Fabricator v{__version__}")
    console.print(f"[dim]{__tagline__}[/]")


if __name__ == "__main__":
    app()
