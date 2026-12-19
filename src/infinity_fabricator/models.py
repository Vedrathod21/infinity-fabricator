"""
Core data models for Infinity Fabricator.
Cloud Dynasty — Eternal Luxury × Celestial Futurism
"""

from __future__ import annotations

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, field_validator
from datetime import datetime
import uuid


class MaterialType(str, Enum):
    PLA = "PLA"
    ABS = "ABS"
    PETG = "PETG"
    NYLON = "Nylon"
    RESIN = "Resin"
    ALUMINUM = "Aluminum"
    STEEL = "Steel"
    CARBON_FIBER = "Carbon Fiber"
    WOOD = "Wood"
    TITANIUM = "Titanium"
    CUSTOM = "Custom"


class ManufacturingProcess(str, Enum):
    FDM_3D_PRINT = "FDM 3D Printing"
    SLA_3D_PRINT = "SLA 3D Printing"
    CNC_MILLING = "CNC Milling"
    LASER_CUT = "Laser Cutting"
    ROBOTIC_ASSEMBLY = "Robotic Assembly"
    CASTING = "Casting"
    INJECTION_MOLD = "Injection Molding"
    MANUAL = "Manual Assembly"


class ComplexityLevel(str, Enum):
    SIMPLE = "simple"
    MODERATE = "moderate"
    COMPLEX = "complex"
    ADVANCED = "advanced"


class MaterialRequirement(BaseModel):
    material: MaterialType
    quantity_grams: float = Field(gt=0)
    estimated_cost_usd: float = Field(ge=0)
    supplier_hint: str = "Generic / Local"
    notes: str = ""


class ComponentSpec(BaseModel):
    name: str
    description: str
    dimensions_mm: Dict[str, float]  # length, width, height or diameter
    material: MaterialType
    process: ManufacturingProcess
    quantity: int = 1
    printable: bool = True
    assembly_order: int = 1


class DesignSpec(BaseModel):
    design_id: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    title: str
    natural_language_idea: str
    summary: str
    complexity: ComplexityLevel
    components: List[ComponentSpec]
    overall_dimensions_mm: Dict[str, float]
    estimated_print_time_hours: float = 0.0
    estimated_total_cost_usd: float = 0.0
    design_notes: List[str] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    @field_validator("overall_dimensions_mm")
    @classmethod
    def validate_dims(cls, v: Dict[str, float]) -> Dict[str, float]:
        if not v:
            raise ValueError("Dimensions required")
        return v


class SimulationResult(BaseModel):
    structural_integrity_score: float = Field(ge=0, le=1)
    thermal_risk: str = "low"
    stress_hotspots: List[str] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)
    simulation_confidence: float = Field(ge=0, le=1, default=0.75)


class ManufacturingPlan(BaseModel):
    plan_id: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    design_id: str
    materials: List[MaterialRequirement]
    process_sequence: List[str]
    gcode_hints: List[str] = Field(default_factory=list)
    robotic_instructions: List[str] = Field(default_factory=list)
    estimated_total_time_hours: float
    estimated_total_cost_usd: float
    safety_notes: List[str] = Field(default_factory=list)
    quality_checks: List[str] = Field(default_factory=list)


class FabricationResult(BaseModel):
    result_id: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    idea: str
    design: DesignSpec
    simulation: SimulationResult
    plan: ManufacturingPlan
    status: str = "ready_for_fabrication"
    brand: str = "Cloud Dynasty — Infinity Fabricator"
    generated_at: datetime = Field(default_factory=datetime.utcnow)

    def summary(self) -> str:
        return (
            f"[{self.brand}]\n"
            f"Idea: {self.idea}\n"
            f"Design: {self.design.title} (ID: {self.design.design_id})\n"
            f"Components: {len(self.design.components)}\n"
            f"Complexity: {self.design.complexity.value}\n"
            f"Est. Cost: ${self.plan.estimated_total_cost_usd:.2f}\n"
            f"Est. Time: {self.plan.estimated_total_time_hours:.1f}h\n"
            f"Status: {self.status}"
        )
