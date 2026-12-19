#!/usr/bin/env python3
"""
Infinity Fabricator Demo Script
Cloud Dynasty — Beyond Boundaries. Beyond Time.
"""

from pathlib import Path
from infinity_fabricator import FabricatorEngine
from infinity_fabricator.exporters import export_json, export_markdown, export_manufacturing_summary

OUT = Path(__file__).parent / "output"
OUT.mkdir(exist_ok=True)

IDEAS = [
    "A modular phone stand with adjustable angle, made of PLA, roughly 120mm tall",
    "Aluminum sensor mounting bracket 80mm x 40mm with two screw holes",
    "Small gearbox housing with two nylon gears for a desktop robot arm",
    "Resin jewelry pendant with fine detail, 40mm diameter",
    "Weatherproof PETG enclosure for outdoor IoT sensor, 150mm x 100mm x 60mm with lid and mounting feet",
]

def main():
    engine = FabricatorEngine()
    print("=" * 70)
    print("  INFINITY FABRICATOR — DEMO")
    print("  Cloud Dynasty | Beyond Boundaries. Beyond Time.")
    print("=" * 70)

    for i, idea in enumerate(IDEAS, 1):
        print(f"\n[{i}/{len(IDEAS)}] Fabricating: {idea[:70]}...")
        result = engine.fabricate(idea)
        print(result.summary())
        stem = f"demo_{i:02d}_{result.design.design_id}"
        export_json(result, OUT / f"{stem}.json")
        export_markdown(result, OUT / f"{stem}.md")
        export_manufacturing_summary(result, OUT / f"{stem}_mfg.txt")
        print(f"  → outputs written under {OUT}")

    print("\n" + "=" * 70)
    print(f"Demo complete. {len(IDEAS)} designs generated.")
    print("=" * 70)

if __name__ == "__main__":
    main()
