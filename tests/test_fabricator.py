"""
Unit and integration tests for Infinity Fabricator.
"""

import pytest
from infinity_fabricator.core import FabricatorEngine
from infinity_fabricator.models import (
    MaterialType,
    ComplexityLevel,
    FabricationResult,
)


@pytest.fixture
def engine():
    return FabricatorEngine(brand="Cloud Dynasty")


def test_simple_box(engine):
    result = engine.fabricate("A simple plastic storage box 120mm x 80mm x 50mm with lid")
    assert isinstance(result, FabricationResult)
    assert result.design.title
    assert len(result.design.components) >= 2  # body + lid
    assert result.design.complexity in (
        ComplexityLevel.SIMPLE,
        ComplexityLevel.MODERATE,
        ComplexityLevel.COMPLEX,
    )
    assert result.plan.estimated_total_cost_usd > 0
    assert result.simulation.structural_integrity_score > 0.4


def test_material_inference_pla(engine):
    result = engine.fabricate("lightweight PLA prototype phone stand")
    mats = {c.material for c in result.design.components}
    assert MaterialType.PLA in mats or MaterialType.ABS in mats


def test_material_inference_metal(engine):
    result = engine.fabricate("aluminum bracket for mounting a sensor")
    mats = {c.material for c in result.design.components}
    assert MaterialType.ALUMINUM in mats


def test_empty_idea_raises(engine):
    with pytest.raises(ValueError):
        engine.fabricate("   ")


def test_dimensions_extraction(engine):
    result = engine.fabricate("a 200mm long enclosure 100mm wide")
    dims = result.design.overall_dimensions_mm
    assert dims["length"] == pytest.approx(200.0, rel=0.01)
    assert dims["width"] == pytest.approx(100.0, rel=0.01)


def test_gear_components(engine):
    result = engine.fabricate("small gearbox with two gears and a housing")
    names = [c.name.lower() for c in result.design.components]
    assert any("gear" in n for n in names)


def test_history(engine):
    engine.fabricate("test object one")
    engine.fabricate("test object two")
    assert len(engine.history) == 2


def test_export_roundtrip(engine, tmp_path):
    from infinity_fabricator.exporters import export_json, export_markdown
    result = engine.fabricate("demo part")
    jpath = tmp_path / "out.json"
    mpath = tmp_path / "out.md"
    export_json(result, jpath)
    export_markdown(result, mpath)
    assert jpath.exists() and jpath.stat().st_size > 50
    assert mpath.exists() and "Cloud Dynasty" in mpath.read_text()


def test_manufacturing_plan_has_safety(engine):
    result = engine.fabricate("safety critical mount")
    assert len(result.plan.safety_notes) >= 3
    assert len(result.plan.quality_checks) >= 3
