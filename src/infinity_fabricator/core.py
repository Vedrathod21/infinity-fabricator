"""
FabricatorEngine — Core intelligence of Infinity Fabricator.

Transforms natural-language ideas into engineering designs,
material requirements, simulation insights and manufacturing plans.

Cloud Dynasty Product | Beyond Boundaries. Beyond Time.
"""

from __future__ import annotations

import re
import math
from typing import Dict, List, Optional, Tuple
from .models import (
    DesignSpec,
    ComponentSpec,
    MaterialRequirement,
    ManufacturingPlan,
    SimulationResult,
    FabricationResult,
    MaterialType,
    ManufacturingProcess,
    ComplexityLevel,
)


# Simple keyword-driven knowledge for the prototype
MATERIAL_KEYWORDS = {
    MaterialType.PLA: ["plastic", "prototype", "light", "toy", "case", "enclosure", "pla"],
    MaterialType.ABS: ["durable", "abs", "impact", "housing"],
    MaterialType.PETG: ["petg", "food", "transparent", "chemical"],
    MaterialType.NYLON: ["nylon", "flexible", "gear", "strong"],
    MaterialType.RESIN: ["resin", "detail", "jewelry", "fine"],
    MaterialType.ALUMINUM: ["aluminum", "aluminium", "metal", "lightweight metal"],
    MaterialType.STEEL: ["steel", "heavy", "structural", "frame"],
    MaterialType.CARBON_FIBER: ["carbon", "fiber", "lightweight strong", "aerospace"],
    MaterialType.WOOD: ["wood", "wooden", "organic"],
    MaterialType.TITANIUM: ["titanium", "medical", "premium"],
}

PROCESS_MAP = {
    MaterialType.PLA: ManufacturingProcess.FDM_3D_PRINT,
    MaterialType.ABS: ManufacturingProcess.FDM_3D_PRINT,
    MaterialType.PETG: ManufacturingProcess.FDM_3D_PRINT,
    MaterialType.NYLON: ManufacturingProcess.FDM_3D_PRINT,
    MaterialType.RESIN: ManufacturingProcess.SLA_3D_PRINT,
    MaterialType.ALUMINUM: ManufacturingProcess.CNC_MILLING,
    MaterialType.STEEL: ManufacturingProcess.CNC_MILLING,
    MaterialType.CARBON_FIBER: ManufacturingProcess.CNC_MILLING,
    MaterialType.WOOD: ManufacturingProcess.LASER_CUT,
    MaterialType.TITANIUM: ManufacturingProcess.CNC_MILLING,
}

# Approximate material costs USD / gram (prototype values)
COST_PER_GRAM = {
    MaterialType.PLA: 0.025,
    MaterialType.ABS: 0.03,
    MaterialType.PETG: 0.035,
    MaterialType.NYLON: 0.06,
    MaterialType.RESIN: 0.08,
    MaterialType.ALUMINUM: 0.15,
    MaterialType.STEEL: 0.08,
    MaterialType.CARBON_FIBER: 0.45,
    MaterialType.WOOD: 0.02,
    MaterialType.TITANIUM: 1.2,
    MaterialType.CUSTOM: 0.1,
}


class FabricatorEngine:
    """
    Main engine that converts natural language ideas into
    complete fabrication packages.
    """

    def __init__(self, brand: str = "Cloud Dynasty"):
        self.brand = brand
        self.history: List[FabricationResult] = []

    def fabricate(self, idea: str, name: Optional[str] = None) -> FabricationResult:
        """
        End-to-end pipeline:
        Idea → DesignSpec → Simulation → ManufacturingPlan → Result
        """
        idea = idea.strip()
        if not idea:
            raise ValueError("Idea cannot be empty")

        design = self._generate_design(idea, name)
        simulation = self._simulate(design)
        plan = self._create_manufacturing_plan(design)
        result = FabricationResult(
            idea=idea,
            design=design,
            simulation=simulation,
            plan=plan,
            brand=f"{self.brand} — Infinity Fabricator",
        )
        self.history.append(result)
        return result

    def _infer_material(self, text: str) -> MaterialType:
        text_l = text.lower()
        scores: Dict[MaterialType, int] = {m: 0 for m in MaterialType}
        for mat, kws in MATERIAL_KEYWORDS.items():
            for kw in kws:
                if kw in text_l:
                    scores[mat] += 1
        best = max(scores, key=scores.get)
        if scores[best] == 0:
            return MaterialType.PLA  # default prototype material
        return best

    def _infer_complexity(self, text: str, n_components: int) -> ComplexityLevel:
        text_l = text.lower()
        advanced_kw = ["robot", "drone", "aerospace", "medical", "precision", "multi-axis"]
        complex_kw = ["assembly", "gear", "mechanism", "joint", "moving"]
        if any(k in text_l for k in advanced_kw) or n_components > 6:
            return ComplexityLevel.ADVANCED
        if any(k in text_l for k in complex_kw) or n_components > 3:
            return ComplexityLevel.COMPLEX
        if n_components > 1:
            return ComplexityLevel.MODERATE
        return ComplexityLevel.SIMPLE

    def _extract_dimensions(self, text: str) -> Dict[str, float]:
        """Very lightweight dimension extraction (mm)."""
        dims = {"length": 100.0, "width": 80.0, "height": 40.0}
        # Look for patterns like 120mm, 5cm, 2in
        patterns = [
            (r"(\d+(?:\.\d+)?)\s*mm", 1.0),
            (r"(\d+(?:\.\d+)?)\s*cm", 10.0),
            (r"(\d+(?:\.\d+)?)\s*in(?:ch)?", 25.4),
        ]
        found = []
        for pat, mult in patterns:
            for m in re.finditer(pat, text.lower()):
                found.append(float(m.group(1)) * mult)
        if found:
            if len(found) >= 3:
                dims = {"length": found[0], "width": found[1], "height": found[2]}
            elif len(found) == 2:
                dims = {"length": found[0], "width": found[1], "height": found[1] * 0.4}
            else:
                dims = {"length": found[0], "width": found[0] * 0.8, "height": found[0] * 0.4}
        return dims

    def _generate_components(
        self, idea: str, material: MaterialType, dims: Dict[str, float]
    ) -> List[ComponentSpec]:
        text_l = idea.lower()
        components: List[ComponentSpec] = []

        # Always create a primary body
        process = PROCESS_MAP.get(material, ManufacturingProcess.FDM_3D_PRINT)
        components.append(
            ComponentSpec(
                name="Primary Body",
                description=f"Main structural body derived from: {idea[:80]}",
                dimensions_mm=dims.copy(),
                material=material,
                process=process,
                quantity=1,
                printable=True,
                assembly_order=1,
            )
        )

        # Heuristic secondary parts
        if any(k in text_l for k in ["lid", "cover", "cap", "top"]):
            lid_dims = {
                "length": dims["length"] * 0.95,
                "width": dims["width"] * 0.95,
                "height": max(2.0, dims["height"] * 0.15),
            }
            components.append(
                ComponentSpec(
                    name="Lid / Cover",
                    description="Matching lid or cover plate",
                    dimensions_mm=lid_dims,
                    material=material,
                    process=process,
                    quantity=1,
                    printable=True,
                    assembly_order=2,
                )
            )

        if any(k in text_l for k in ["stand", "base", "foot", "mount"]):
            base_dims = {
                "length": dims["length"] * 1.1,
                "width": dims["width"] * 1.1,
                "height": max(5.0, dims["height"] * 0.2),
            }
            components.append(
                ComponentSpec(
                    name="Base / Stand",
                    description="Support base or mounting plate",
                    dimensions_mm=base_dims,
                    material=material,
                    process=process,
                    quantity=1,
                    printable=True,
                    assembly_order=0,
                )
            )

        if any(k in text_l for k in ["gear", "wheel", "pulley"]):
            components.append(
                ComponentSpec(
                    name="Drive Gear",
                    description="Functional gear or wheel element",
                    dimensions_mm={"diameter": min(dims.values()) * 0.4, "height": 8.0},
                    material=MaterialType.NYLON if material == MaterialType.PLA else material,
                    process=ManufacturingProcess.FDM_3D_PRINT,
                    quantity=2,
                    printable=True,
                    assembly_order=3,
                )
            )

        if any(k in text_l for k in ["bracket", "clamp", "holder", "clip"]):
            components.append(
                ComponentSpec(
                    name="Bracket / Clamp",
                    description="Mounting or clamping hardware",
                    dimensions_mm={
                        "length": dims["length"] * 0.3,
                        "width": 20.0,
                        "height": 15.0,
                    },
                    material=material,
                    process=process,
                    quantity=2,
                    printable=True,
                    assembly_order=4,
                )
            )

        if any(k in text_l for k in ["enclosure", "box", "case", "housing"]):
            # already have body; add optional internal tray
            components.append(
                ComponentSpec(
                    name="Internal Tray",
                    description="Internal organizational tray or PCB mount",
                    dimensions_mm={
                        "length": dims["length"] * 0.85,
                        "width": dims["width"] * 0.85,
                        "height": 3.0,
                    },
                    material=material,
                    process=process,
                    quantity=1,
                    printable=True,
                    assembly_order=2,
                )
            )

        return components

    def _estimate_volume_cm3(self, dims: Dict[str, float]) -> float:
        # crude bounding-box volume in cm³
        vals = list(dims.values())
        if "diameter" in dims:
            r = dims["diameter"] / 2 / 10  # mm → cm
            h = dims.get("height", 10) / 10
            return math.pi * r * r * h
        # assume mm
        l, w, h = [v / 10 for v in (vals + [10, 10, 10])[:3]]
        return max(0.1, l * w * h * 0.35)  # 35% fill factor heuristic

    def _generate_design(self, idea: str, name: Optional[str]) -> DesignSpec:
        material = self._infer_material(idea)
        dims = self._extract_dimensions(idea)
        components = self._generate_components(idea, material, dims)
        complexity = self._infer_complexity(idea, len(components))

        total_vol = sum(self._estimate_volume_cm3(c.dimensions_mm) * c.quantity for c in components)
        # density approx 1.2 g/cm³ for plastics
        total_grams = total_vol * 1.2
        cost = total_grams * COST_PER_GRAM.get(material, 0.03)

        # print time heuristic: ~15 cm³/h for FDM
        print_hours = total_vol / 12.0 if material in (
            MaterialType.PLA, MaterialType.ABS, MaterialType.PETG, MaterialType.NYLON
        ) else total_vol / 6.0

        title = name or self._title_from_idea(idea)

        notes = [
            f"Primary material inferred: {material.value}",
            f"Complexity assessed as: {complexity.value}",
            "This is a generative prototype design — engineering validation required before physical production.",
            "Cloud Dynasty Infinity Fabricator does not replace professional engineering sign-off.",
        ]

        return DesignSpec(
            title=title,
            natural_language_idea=idea,
            summary=f"Generative design for: {idea[:120]}",
            complexity=complexity,
            components=components,
            overall_dimensions_mm=dims,
            estimated_print_time_hours=round(print_hours, 2),
            estimated_total_cost_usd=round(cost, 2),
            design_notes=notes,
        )

    def _title_from_idea(self, idea: str) -> str:
        words = re.findall(r"[A-Za-z0-9]+", idea)
        if not words:
            return "Untitled Fabrication"
        title = " ".join(w.capitalize() for w in words[:6])
        return title[:60]

    def _simulate(self, design: DesignSpec) -> SimulationResult:
        # Heuristic simulation scores
        score = 0.85
        thermal = "low"
        hotspots: List[str] = []
        recs: List[str] = []

        if design.complexity in (ComplexityLevel.COMPLEX, ComplexityLevel.ADVANCED):
            score -= 0.1
            recs.append("Perform detailed FEA before load-bearing use.")
        if any(c.material in (MaterialType.PLA,) for c in design.components):
            thermal = "moderate"
            recs.append("PLA softens above ~60°C — avoid high-temperature environments.")
        if len(design.components) > 4:
            hotspots.append("Assembly interfaces may concentrate stress.")
            score -= 0.05

        score = max(0.4, min(0.98, score))
        return SimulationResult(
            structural_integrity_score=round(score, 2),
            thermal_risk=thermal,
            stress_hotspots=hotspots,
            recommendations=recs or ["Design appears suitable for prototype fabrication."],
            simulation_confidence=0.72,
        )

    def _create_manufacturing_plan(self, design: DesignSpec) -> ManufacturingPlan:
        materials: List[MaterialRequirement] = []
        mat_totals: Dict[MaterialType, float] = {}

        for c in design.components:
            vol = self._estimate_volume_cm3(c.dimensions_mm) * c.quantity
            grams = vol * 1.2
            mat_totals[c.material] = mat_totals.get(c.material, 0) + grams

        for mat, grams in mat_totals.items():
            cost = grams * COST_PER_GRAM.get(mat, 0.05)
            materials.append(
                MaterialRequirement(
                    material=mat,
                    quantity_grams=round(grams, 1),
                    estimated_cost_usd=round(cost, 2),
                    supplier_hint="Local filament / stock supplier",
                    notes=f"Approx. for all {mat.value} components",
                )
            )

        sequence = [
            "1. Finalize CAD models from design specification",
            "2. Slice printable components (0.2 mm layer height recommended for prototypes)",
            "3. Prepare build plate / fixtures",
            "4. Execute additive or subtractive manufacturing per component",
            "5. Post-process (support removal, sanding, annealing if required)",
            "6. Assemble according to assembly_order",
            "7. Perform quality checks and functional test",
        ]

        gcode_hints = [
            "Layer height: 0.2 mm",
            "Infill: 20–40% depending on strength needs",
            "Walls: 3–4 perimeters",
            "Supports: tree or normal as geometry requires",
            "Bed temperature: material-dependent (PLA ~60°C)",
        ]

        robotic = [
            "If robotic arm available: pick-and-place components by assembly_order",
            "Use force-limited end-effector for delicate parts",
            "Vision verification of fit before permanent fastening",
        ]

        safety = [
            "Wear appropriate PPE for the chosen process",
            "Ensure adequate ventilation for FDM/SLA",
            "Verify machine calibration before long prints",
            "Never leave unattended high-temperature processes unattended without monitoring",
        ]

        quality = [
            "Dimensional check against design_mm tolerances (±0.3 mm typical for FDM)",
            "Visual inspection for layer adhesion and warping",
            "Functional fit test of mating parts",
            "Load test only after engineering review for structural parts",
        ]

        total_cost = sum(m.estimated_cost_usd for m in materials) + 5.0  # misc
        total_time = design.estimated_print_time_hours + len(design.components) * 0.5

        return ManufacturingPlan(
            design_id=design.design_id,
            materials=materials,
            process_sequence=sequence,
            gcode_hints=gcode_hints,
            robotic_instructions=robotic,
            estimated_total_time_hours=round(total_time, 1),
            estimated_total_cost_usd=round(total_cost, 2),
            safety_notes=safety,
            quality_checks=quality,
        )
