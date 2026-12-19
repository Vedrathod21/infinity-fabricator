import {
  exportCsvBom,
  exportDxfDrawing,
  exportGcode,
  exportJson,
  exportManufacturingSummary,
  exportMarkdown,
  exportSvgDrawing,
} from './exporters.ts';
import { exportPdfReport } from './pdfExporter.ts';
import { exportXlsxWorkbook } from './xlsxExporter.ts';
import { exportDocxReport } from './docxExporter.ts';
import { exportCadQueryScript, exportOpenScadScript } from './cadScriptExporter.ts';
import { runEngineeringPipeline } from './agentOrchestrator.ts';
import { runScenarioMatrix } from './scenarioEngine.ts';
import { buildEngineeringKnowledgeGraph } from './knowledgeGraph.ts';
import { runThreeLevelAudit } from './auditEngine.ts';
import { createStoreZip } from './zipStore.ts';
import type { FabricationResult } from './models.ts';

/**
 * Packages the complete engineering deliverable set for a FabricationResult
 * into a single uncompressed PKZIP (.zip) archive using the shared zipStore.
 */
export function exportEngineeringBundleZip(result: FabricationResult): Uint8Array {
  const enc = new TextEncoder();
  const id = result.design.design_id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'design';
  const pipeline = runEngineeringPipeline(result);
  const scenarios = runScenarioMatrix(result);
  const kg = buildEngineeringKnowledgeGraph(result);
  const audit = runThreeLevelAudit(result);

  const readme = [
    `INFINITY FABRICATOR — Complete Engineering Deliverable Bundle`,
    `===============================================================`,
    `Project: ${result.design.title}`,
    `Design ID: ${id}`,
    `Brand: ${result.brand}`,
    `Engine Source: ${result.engine_source ?? 'parametric-core'}`,
    `Generated: ${result.generated_at}`,
    ``,
    `CONTENTS`,
    `--------`,
    `01_result.json          Structured FabricationResult specification`,
    `02_report.pdf           Multi-page PDF 1.4 engineering report`,
    `03_report.docx          Editable Word OOXML engineering report`,
    `04_workbook.xlsx        Multi-sheet Excel BOM & batch cost workbook`,
    `05_bom.csv              Formula-safe CSV bill of materials`,
    `06_report.md            Markdown technical brief`,
    `07_manufacturing.txt    Manufacturing & robotic instruction summary`,
    `08_drawing.dxf          2D AutoCAD-compatible DXF outline (AC1009)`,
    `09_blueprint.svg        2D vector blueprint (XML-escaped)`,
    `10_toolpath.gcode       Starter G-code preview (re-slice before use)`,
    `11_parametric.scad      Runnable OpenSCAD parametric CSG script`,
    `12_cadquery.py          Runnable CadQuery Python STEP/IGES script`,
    `13_pipeline_report.json 10-stage engineering pipeline execution trace`,
    `14_scenario_matrix.json 5-scenario analytical stress & mitigation report`,
    `15_knowledge_graph.mmd  Typed engineering traceability graph (Mermaid)`,
    `16_audit_report.json    3-level prototype readiness audit report`,
    ``,
    `SAFETY & PROVENANCE NOTICE`,
    `--------------------------`,
    `Analytical calculations are engineering approximations, NOT certified FEA.`,
    `Starter G-code is a preview only and must be re-sliced and safety-checked`,
    `for your target machine. Qualified human review is required before physical`,
    `fabrication or safety-critical deployment.`,
  ].join('\n');

  return createStoreZip([
    { name: `${id}/README.txt`, data: enc.encode(readme) },
    { name: `${id}/01_result.json`, data: enc.encode(exportJson(result)) },
    { name: `${id}/02_report.pdf`, data: exportPdfReport(result) },
    { name: `${id}/03_report.docx`, data: exportDocxReport(result) },
    { name: `${id}/04_workbook.xlsx`, data: exportXlsxWorkbook(result) },
    { name: `${id}/05_bom.csv`, data: enc.encode(exportCsvBom(result)) },
    { name: `${id}/06_report.md`, data: enc.encode(exportMarkdown(result)) },
    { name: `${id}/07_manufacturing.txt`, data: enc.encode(exportManufacturingSummary(result)) },
    { name: `${id}/08_drawing.dxf`, data: enc.encode(exportDxfDrawing(result)) },
    { name: `${id}/09_blueprint.svg`, data: enc.encode(exportSvgDrawing(result)) },
    { name: `${id}/10_toolpath.gcode`, data: enc.encode(exportGcode(result)) },
    { name: `${id}/11_parametric.scad`, data: enc.encode(exportOpenScadScript(result)) },
    { name: `${id}/12_cadquery.py`, data: enc.encode(exportCadQueryScript(result)) },
    { name: `${id}/13_pipeline_report.json`, data: enc.encode(JSON.stringify(pipeline, null, 2)) },
    { name: `${id}/14_scenario_matrix.json`, data: enc.encode(JSON.stringify(scenarios, null, 2)) },
    { name: `${id}/15_knowledge_graph.mmd`, data: enc.encode(kg.mermaid) },
    { name: `${id}/16_audit_report.json`, data: enc.encode(JSON.stringify(audit, null, 2)) },
  ]);
}
