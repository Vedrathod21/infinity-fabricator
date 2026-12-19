import assert from 'node:assert/strict';
import { FabricatorEngine } from '../src/lib/core.ts';
import { MaterialType } from '../src/lib/models.ts';
import {
  MATERIAL_DATABASE,
  costPerStrengthUnit,
  getMaterialProfile,
  recommendMaterials,
  specificStrength,
} from '../src/lib/materialDatabase.ts';
import { DEFAULT_MACHINE_PROFILES, checkMachineFit } from '../src/lib/machines.ts';
import { calculateCostBreakdown, runAnalyticalEvaluation } from '../src/lib/engineeringPhysics.ts';
import { applyOptimizationVariant, generateOptimizationAlternatives } from '../src/lib/optimizer.ts';
import { analyzeRequirements } from '../src/lib/requirements.ts';
import {
  exportCsvBom,
  exportDxfDrawing,
  exportGcode,
  exportJson,
  exportManufacturingSummary,
  exportMarkdown,
  exportSvgDrawing,
} from '../src/lib/exporters.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const engine = new FabricatorEngine('Cloud Dynasty');

test('legacy regression: box + lid', () => {
  const r = engine.fabricate('A simple plastic storage box 120mm x 80mm x 50mm with lid');
  assert.ok(r.design.components.length >= 2);
  assert.ok(r.plan.estimated_total_cost_usd > 0);
  assert.ok(r.simulation.structural_integrity_score > 0.4);
});

test('legacy regression: material inference & empty guard', () => {
  const metal = engine.fabricate('aluminum bracket for mounting a sensor');
  assert.ok(metal.design.components.some((c) => c.material === MaterialType.ALUMINUM));
  assert.throws(() => engine.fabricate('   '));
});

test('legacy regression: dimension extraction & gears', () => {
  const d = engine.fabricate('a 200mm long enclosure 100mm wide');
  assert.ok(Math.abs(d.design.overall_dimensions_mm.length - 200) < 0.01);
  assert.ok(Math.abs(d.design.overall_dimensions_mm.width - 100) < 0.01);
  const g = engine.fabricate('small gearbox with two gears and a housing');
  assert.ok(g.design.components.some((c) => c.name.toLowerCase().includes('gear')));
});

test('material database properties and recommendations', () => {
  assert.ok(MATERIAL_DATABASE.length >= 14);
  const al = getMaterialProfile('Aluminum');
  assert.ok(specificStrength(al) > 80);
  assert.ok(costPerStrengthUnit(al) > 0);
  const recs = recommendMaterials({ maxTempC: 120, minYieldMpa: 200, preferLightweight: true });
  assert.ok(recs.length === 5);
  assert.ok(recs[0].score >= recs[4].score);
});

test('analytical physics, thermal margin, and gear Lewis equation', () => {
  const bracket = engine.fabricate('Aluminum sensor mounting bracket 80mm x 40mm');
  const metrics = runAnalyticalEvaluation(bracket, { appliedLoadN: 80, ambientTempC: 25 });
  assert.equal(metrics.basis, 'analytical');
  assert.ok(metrics.factor_of_safety > 0);
  assert.ok(metrics.thermal_margin_c > 100);
  assert.ok(metrics.dfa_score >= 45 && metrics.dfa_score <= 100);

  const gearbox = engine.fabricate('Small gearbox housing with two nylon gears');
  const gMetrics = runAnalyticalEvaluation(gearbox, { appliedLoadN: 40 });
  assert.ok(gMetrics.formula_label.includes('Lewis'));
});

test('machine profile build-volume fit check', () => {
  const big = engine.fabricate('Large enclosure 500mm x 400mm x 300mm');
  const desktop = DEFAULT_MACHINE_PROFILES.find((m) => m.id === 'fdm_desktop_250')!;
  const fit = checkMachineFit(big.design.components, desktop);
  assert.equal(fit.fits_all_parts, false);
  assert.ok(fit.oversized_parts.length >= 1);
});

test('cost breakdown and batch production tiers', () => {
  const part = engine.fabricate('Weatherproof PETG enclosure 150mm x 100mm x 60mm');
  const cost = calculateCostBreakdown(part, 4.5);
  assert.ok(cost.unit_total_usd > cost.material_cost_usd);
  assert.equal(cost.batch_tiers.length, 4);
  assert.ok(cost.batch_tiers[3].unit_usd < cost.batch_tiers[0].unit_usd);
});

test('optimization alternatives and variant generation', () => {
  const part = engine.fabricate('Titanium aerospace bracket 100mm x 50mm x 20mm');
  const alts = generateOptimizationAlternatives(part);
  assert.equal(alts.length, 3);
  const light = applyOptimizationVariant(part, alts[0]);
  assert.notEqual(light.design.design_id, part.design.design_id);
  assert.ok(light.design.title.includes('Lightweight'));
});

test('requirement analysis clarification questions', () => {
  const vague = analyzeRequirements('a small holder');
  assert.equal(vague.has_dimensions, false);
  assert.ok(vague.clarification_questions.length >= 3);
  const rich = analyzeRequirements('Outdoor PETG enclosure 150mm x 100mm supporting 10 kg load');
  assert.equal(rich.completeness_pct, 100);
});

test('all exporters produce valid non-empty formats (incl. DXF, SVG, CSV formula neutralization)', () => {
  const r = engine.fabricate('PLA phone stand 120mm tall');
  r.design.components[0].name = '=SUM(1,2) Phone Stand';
  r.design.title = 'Stand <script> & Test';
  assert.ok(exportJson(r).length > 80);
  assert.ok(exportMarkdown(r).includes('Cloud Dynasty'));
  assert.ok(exportManufacturingSummary(r).includes('MATERIALS'));
  assert.ok(exportGcode(r).includes('G90'));
  const csv = exportCsvBom(r);
  assert.ok(csv.includes('Assembly Order'));
  assert.ok(csv.includes("'=SUM(1,2) Phone Stand"), 'CSV formula characters should be neutralized');
  const dxf = exportDxfDrawing(r);
  assert.ok(dxf.includes('AC1009') && dxf.includes('ENDSEC') && dxf.endsWith('EOF'));
  const svg = exportSvgDrawing(r);
  assert.ok(svg.startsWith('<?xml') && svg.includes('<svg') && svg.includes('TOP VIEW'));
  assert.ok(!svg.includes('<script>'), 'SVG title should be XML-escaped');
});

console.log(`\nALL ${passed} AUTOMATED TESTS PASSED`);
