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
import { exportPdfReport } from '../src/lib/pdfExporter.ts';
import { exportXlsxWorkbook } from '../src/lib/xlsxExporter.ts';
import { exportDocxReport } from '../src/lib/docxExporter.ts';
import { validateGcode } from '../src/lib/gcodeValidator.ts';
import { refineDesign } from '../src/lib/refinement.ts';
import { computeMassProperties } from '../src/lib/massProperties.ts';
import { computeParetoFront } from '../src/lib/paretoOptimizer.ts';
import { runEngineeringPipeline } from '../src/lib/agentOrchestrator.ts';
import { CAD_TEMPLATES } from '../src/lib/cadTemplates.ts';
import { cToF, inToMm, mmToIn, mpaToKsi } from '../src/lib/units.ts';
import { buildThreeMfArchive } from '../src/lib/threeMfExporter.ts';
import { buildOpenApiSpec } from '../src/lib/openapi.ts';
import { exportCadQueryScript, exportOpenScadScript } from '../src/lib/cadScriptExporter.ts';
import { exportEngineeringBundleZip } from '../src/lib/bundleExporter.ts';
import { runScenarioMatrix } from '../src/lib/scenarioEngine.ts';
import { buildEngineeringKnowledgeGraph } from '../src/lib/knowledgeGraph.ts';
import { runThreeLevelAudit } from '../src/lib/auditEngine.ts';
import {
  MASTER_DOMAIN_TEAMS,
  getTotalUniqueRoleCount,
  matchTeamForIdea,
} from '../src/lib/domainTeams.ts';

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

test('PDF 1.4 engineering report exporter produces valid document structure', () => {
  const r = engine.fabricate('Weatherproof PETG IoT enclosure 140mm x 95mm x 55mm with lid');
  r.design.title = 'Enclosure (Rev A) \\ Test';
  const pdf = exportPdfReport(r);
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('xref\n'));
  assert.ok(text.includes('startxref\n'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.ok(text.includes('NOT CERTIFIED FOR PRODUCTION'));
  assert.ok(pdf.byteLength > 1800);
});

test('3MF archive exporter produces valid PKZIP STORE package with CRC32 and OPCXML', () => {
  const archive = buildThreeMfArchive('Test <Cube>', [
    {
      name: 'Cube',
      vertices: [0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 10, 0],
      triangles: [0, 1, 2, 0, 2, 3],
    },
  ]);
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50, 'Local file header signature missing');
  const eocdSig = view.getUint32(archive.byteLength - 22, true);
  assert.equal(eocdSig, 0x06054b50, 'End of central directory signature missing');
  assert.equal(view.getUint16(archive.byteLength - 12, true), 3, 'Expected 3 archive entries');
  const asText = new TextDecoder('utf-8').decode(archive);
  assert.ok(asText.includes('[Content_Types].xml'));
  assert.ok(asText.includes('3D/3dmodel.model'));
  assert.ok(asText.includes('Test &lt;Cube&gt;'), '3MF title should be XML-escaped');
});

test('OpenAPI 3.1 spec exposes core /api/v1 routes', () => {
  const spec = buildOpenApiSpec();
  assert.equal(spec.openapi, '3.1.0');
  assert.ok('/fabricate' in spec.paths);
  assert.ok('/fabricate/ai' in spec.paths);
  assert.ok('/export/{format}' in spec.paths);
  assert.ok('/refine' in spec.paths);
  assert.ok('/results/{id}/analyze' in spec.paths);
  assert.ok('/openapi.json' in spec.paths);
});

test('Excel XLSX workbook exporter produces valid multi-sheet OOXML package', () => {
  const r = engine.fabricate('PLA sensor enclosure 120mm x 80mm x 40mm');
  r.design.components[0].name = '=HYPERLINK("http://bad")';
  const xlsx = exportXlsxWorkbook(r);
  const view = new DataView(xlsx.buffer, xlsx.byteOffset, xlsx.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50, 'XLSX local header signature missing');
  assert.equal(view.getUint32(xlsx.byteLength - 22, true), 0x06054b50, 'XLSX EOCD missing');
  assert.equal(view.getUint16(xlsx.byteLength - 12, true), 7, 'Expected 7 OOXML entries');
  const txt = new TextDecoder('utf-8').decode(xlsx);
  assert.ok(txt.includes('xl/workbook.xml'));
  assert.ok(txt.includes('xl/worksheets/sheet3.xml'));
  assert.ok(txt.includes('&apos;=HYPERLINK('), 'Excel formula injection must be neutralized');
});

test('analytical vibration frequency scales with material stiffness', () => {
  const pla = engine.fabricate('PLA bracket 100mm x 40mm x 20mm');
  const alu = engine.fabricate('Aluminum bracket 100mm x 40mm x 20mm');
  const pMetrics = runAnalyticalEvaluation(pla);
  const aMetrics = runAnalyticalEvaluation(alu);
  assert.ok(pMetrics.natural_frequency_hz > 0);
  assert.ok(aMetrics.natural_frequency_hz > pMetrics.natural_frequency_hz);
});

test('context-aware design refinement updates dimensions, wall thickness, and material', () => {
  const base = engine.fabricate('PLA storage box 100mm x 80mm x 40mm with lid');
  const { result: refined, changes } = refineDesign(base, '25% wider in Aluminum, walls 4.5mm');
  assert.notEqual(refined.design.design_id, base.design.design_id);
  assert.equal(refined.design.overall_dimensions_mm.width, 100);
  assert.equal(refined.design.components[0].material, MaterialType.ALUMINUM);
  assert.equal(refined.design.components[0].cad?.wall_thickness_mm, 4.5);
  assert.ok(changes.length >= 3);
});

test('DOCX report exporter produces valid Word OOXML package', () => {
  const r = engine.fabricate('Aluminum mounting plate 100mm x 80mm x 10mm');
  r.design.title = 'Plate <A> & B';
  const docx = exportDocxReport(r);
  const view = new DataView(docx.buffer, docx.byteOffset, docx.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50, 'DOCX local header missing');
  assert.equal(view.getUint32(docx.byteLength - 22, true), 0x06054b50, 'DOCX EOCD missing');
  assert.equal(view.getUint16(docx.byteLength - 12, true), 3, 'Expected 3 DOCX entries');
  const txt = new TextDecoder('utf-8').decode(docx);
  assert.ok(txt.includes('word/document.xml'));
  assert.ok(txt.includes('Plate &lt;A&gt; &amp; B'), 'DOCX title must be XML-escaped');
});

test('G-code validator flags out-of-envelope moves and unsafe temperatures', () => {
  const desktop = DEFAULT_MACHINE_PROFILES.find((m) => m.id === 'fdm_desktop_250')!;
  const safe = validateGcode('G21\nG90\nG28\nM104 S210\nG1 X50 Y50 Z10', desktop);
  assert.equal(safe.safe_to_preview, true);
  assert.equal(safe.has_mm_units, true);
  assert.equal(safe.has_homing, true);

  const unsafe = validateGcode('G21\nG90\nM109 S360\nG1 X300 Y50 Z10', desktop);
  assert.equal(unsafe.safe_to_preview, false);
  assert.ok(unsafe.errors.length >= 2);
});

test('metric and imperial unit conversions are deterministic and reversible', () => {
  assert.ok(Math.abs(inToMm(mmToIn(127)) - 127) < 1e-6);
  assert.ok(Math.abs(mmToIn(25.4) - 1.0) < 1e-6);
  assert.equal(cToF(100), 212);
  assert.ok(mpaToKsi(68.94757) > 9.99 && mpaToKsi(68.94757) < 10.01);
});

test('mass properties engine computes volume, mass, CoM, and principal inertia', () => {
  const alu = engine.fabricate('Aluminum mounting enclosure 120mm x 80mm x 40mm with lid');
  const pla = engine.fabricate('PLA mounting enclosure 120mm x 80mm x 40mm with lid');
  const aMp = computeMassProperties(alu);
  const pMp = computeMassProperties(pla);
  assert.ok(aMp.total_mass_g > pMp.total_mass_g * 2);
  assert.ok(aMp.total_volume_cm3 > 0 && aMp.total_surface_area_cm2 > 0);
  assert.ok(aMp.inertia_g_mm2.ixx > 0 && aMp.inertia_g_mm2.iyy > 0 && aMp.inertia_g_mm2.izz > 0);
});

test('Pareto front explorer returns non-dominated trade-off frontier', () => {
  const part = engine.fabricate('Weatherproof PETG enclosure 140mm x 95mm x 50mm with lid');
  const pareto = computeParetoFront(part, 30);
  assert.equal(pareto.candidates.length, 24);
  assert.ok(pareto.frontier.length >= 1);
  assert.ok(pareto.frontier.every((c) => c.is_pareto_optimal));
});

test('10-stage engineering pipeline runs deterministically with human approval gate', () => {
  const part = engine.fabricate('Aluminum sensor bracket 100mm x 50mm x 30mm supporting 10 kg load');
  const report = runEngineeringPipeline(part, 'cnc_3axis');
  assert.equal(report.stages.length, 10);
  assert.equal(report.requires_human_approval, true);
  assert.ok(report.total_duration_ms > 0);
  assert.equal(report.stages[9].mode, 'human-gate');
});

test('reusable CAD templates fabricate cleanly with valid assemblies', () => {
  assert.ok(CAD_TEMPLATES.length >= 5);
  for (const tpl of CAD_TEMPLATES) {
    const res = engine.fabricate(tpl.idea, tpl.title);
    assert.ok(res.design.components.length >= 1, `Template ${tpl.id} produced no components`);
    assert.ok(computeMassProperties(res).total_mass_g > 0);
  }
});

test('OpenSCAD script exporter emits valid parametric modules and escapes comments', () => {
  const part = engine.fabricate('Weatherproof PETG enclosure 140mm x 95mm x 50mm with lid');
  part.design.title = 'Box */\nInjected';
  const scad = exportOpenScadScript(part);
  assert.ok(scad.includes('$fn = 48;'));
  assert.ok(scad.includes('module rounded_box('));
  assert.ok(scad.includes('difference()'));
  assert.ok(scad.includes('union()'));
  assert.ok(!scad.includes('Box */\nInjected'));
});

test('CadQuery Python script exporter emits STEP/IGES export script safely', () => {
  const part = engine.fabricate('Aluminum mounting bracket 100mm x 50mm x 30mm');
  part.design.title = 'Bracket "Alpha" \\ Test';
  const py = exportCadQueryScript(part);
  assert.ok(py.includes('import cadquery as cq'));
  assert.ok(py.includes('assy.export('));
  assert.ok(py.includes('.step'));
  assert.ok(py.includes('.iges'));
  assert.ok(py.includes('Bracket \\"Alpha\\" \\\\ Test'));
});

test('scenario stress matrix sweeps 5 load/temperature envelopes monotonically', () => {
  const part = engine.fabricate('PLA sensor bracket 100mm x 40mm x 20mm');
  const report = runScenarioMatrix(part, { nominalLoadN: 30, nominalTempC: 25 });
  assert.equal(report.basis, 'analytical_approximation');
  assert.equal(report.scenarios.length, 5);
  assert.ok(report.scenarios[0].applied_load_n < report.scenarios[4].applied_load_n);
  assert.ok(report.scenarios[0].factor_of_safety >= report.scenarios[4].factor_of_safety);
  assert.ok(report.scenarios.every((s) => s.mitigation.length > 10));
});

test('engineering bundle ZIP packages all 17 deliverables with valid PKZIP structure', () => {
  const part = engine.fabricate('Aluminum NEMA-17 bracket 80mm x 60mm x 25mm');
  const zip = exportEngineeringBundleZip(part);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50, 'Bundle local header missing');
  assert.equal(view.getUint32(zip.byteLength - 22, true), 0x06054b50, 'Bundle EOCD missing');
  assert.equal(view.getUint16(zip.byteLength - 12, true), 17, 'Expected 17 bundle entries');
  const text = new TextDecoder('utf-8').decode(zip);
  assert.ok(text.includes('README.txt'));
  assert.ok(text.includes('11_parametric.scad'));
  assert.ok(text.includes('12_cadquery.py'));
  assert.ok(text.includes('13_pipeline_report.json'));
  assert.ok(text.includes('14_scenario_matrix.json'));
  assert.ok(text.includes('15_knowledge_graph.mmd'));
  assert.ok(text.includes('16_audit_report.json'));
});

test('engineering knowledge graph builds valid Mermaid traceability diagram', () => {
  const part = engine.fabricate('Weatherproof PETG enclosure 140mm x 95mm x 50mm with lid');
  const kg = buildEngineeringKnowledgeGraph(part, 'fdm_desktop_250');
  assert.ok(kg.nodes.length >= 6);
  assert.ok(kg.edges.length >= 6);
  assert.ok(kg.mermaid.startsWith('flowchart LR'));
  assert.ok(kg.mermaid.includes('Human Engineering QA Gate'));
});

test('3-level audit engine flags unverified FEA and human sign-off honestly', () => {
  const part = engine.fabricate('Aluminum sensor bracket 100mm x 50mm x 30mm');
  const report = runThreeLevelAudit(part, 'cnc_3axis');
  assert.equal(report.certified_for_production, false);
  assert.equal(report.findings.length, 10);
  assert.ok(report.summary.unverified >= 2);
  assert.ok(report.prototype_readiness_pct >= 0 && report.prototype_readiness_pct <= 100);
});

test('all 6 deduplicated Master Design Teams map every role into 5 departments', () => {
  assert.equal(MASTER_DOMAIN_TEAMS.length, 6);
  assert.equal(getTotalUniqueRoleCount(), 125);
  for (const team of MASTER_DOMAIN_TEAMS) {
    assert.equal(team.departments.length, 5, `${team.id} must have 5 departments`);
    const assigned = new Set(team.departments.flatMap((d) => d.roles));
    for (const role of team.roles) {
      assert.ok(assigned.has(role), `Role "${role}" missing from departments of ${team.id}`);
    }
    assert.ok(team.starterPrompt.length > 20);
  }
});

test('matchTeamForIdea routes prompts accurately across all 6 domains', () => {
  assert.equal(matchTeamForIdea('luxury living room smart lighting sconce').team.id, 'interior');
  assert.equal(matchTeamForIdea('commercial cafe espresso counter and menu layout').team.id, 'cafe');
  assert.equal(matchTeamForIdea('FPGA processor RTL logic circuit enclosure').team.id, 'logic');
  assert.equal(matchTeamForIdea('electric vehicle EV supercar battery chassis').team.id, 'car');
  assert.equal(matchTeamForIdea('superbike motorcycle handlebar brake mount').team.id, 'bike');
  assert.equal(matchTeamForIdea('haute couture fashion runway pendant accessory').team.id, 'fashion');
});

console.log(`\nALL ${passed} AUTOMATED TESTS PASSED`);
