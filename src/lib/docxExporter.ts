import type { FabricationResult } from './models.ts';
import { calculateCostBreakdown, runAnalyticalEvaluation } from './engineeringPhysics.ts';
import { getMaterialProfile } from './materialDatabase.ts';
import { createStoreZip, escapeXml } from './zipStore.ts';

function para(text: string, opts?: { bold?: boolean; size?: number; color?: string; spaceAfter?: number }): string {
  const rPrParts: string[] = [];
  if (opts?.bold) rPrParts.push('<w:b/>');
  if (opts?.size) rPrParts.push(`<w:sz w:val="${opts.size * 2}"/>`);
  if (opts?.color) rPrParts.push(`<w:color w:val="${opts.color}"/>`);
  const rPr = rPrParts.length > 0 ? `<w:rPr>${rPrParts.join('')}</w:rPr>` : '';
  const pPr =
    opts?.spaceAfter !== undefined
      ? `<w:pPr><w:spacing w:after="${opts.spaceAfter}"/></w:pPr>`
      : '<w:pPr><w:spacing w:after="100"/></w:pPr>';
  return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

function heading(text: string): string {
  return `<w:p><w:pPr><w:spacing w:before="220" w:after="80"/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="4" w:color="C8A96B"/></w:pBdr></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="0F172A"/></w:rPr><w:t>${escapeXml(text.toUpperCase())}</w:t></w:r></w:p>`;
}

function bullet(text: string): string {
  return para(`• ${text}`, { size: 10, spaceAfter: 60 });
}

/**
 * Generates a real OOXML Word document (.docx) using the shared pure-TS
 * PKZIP STORE builder. Opens in Microsoft Word, LibreOffice Writer, and Google Docs.
 */
export function exportDocxReport(result: FabricationResult): Uint8Array {
  const encoder = new TextEncoder();
  const { design, plan } = result;
  const mat = getMaterialProfile(design.components[0]?.material ?? 'PLA');
  const analytical = runAnalyticalEvaluation(result);
  const cost = calculateCostBreakdown(result);
  const dims = design.overall_dimensions_mm;

  const blocks: string[] = [
    para('CLOUD DYNASTY — INFINITY FABRICATOR', { bold: true, size: 10, color: 'C8A96B', spaceAfter: 40 }),
    para(design.title, { bold: true, size: 20, color: '0B1120', spaceAfter: 60 }),
    para(
      `Design ID: ${design.design_id}  |  Engine: ${result.engine_source === 'gemini-ai' ? 'Gemini AI' : 'Parametric Core'}  |  Generated: ${result.generated_at}Z`,
      { size: 9, color: '55627A', spaceAfter: 160 },
    ),

    heading('1. Product Overview'),
    para(`Original Idea: ${result.idea}`, { size: 10 }),
    para(design.summary, { size: 10 }),
    para(
      `Overall Size: ${(dims.length ?? 0).toFixed(1)} × ${(dims.width ?? 0).toFixed(1)} × ${(dims.height ?? 0).toFixed(1)} mm  |  Complexity: ${design.complexity}  |  Components: ${design.components.length}`,
      { size: 10, bold: true },
    ),

    heading('2. Component Bill of Materials'),
    ...design.components.map((c) => {
      const dimStr = Object.entries(c.dimensions_mm)
        .map(([k, v]) => `${k}=${v}`)
        .join(', ');
      return bullet(
        `[Order ${c.assembly_order}] ${c.name} — ${c.material} (${c.process}), Qty ${c.quantity}, ${dimStr} mm. ${c.description}`,
      );
    }),

    heading('3. Primary Material Reference'),
    para(
      `${mat.name}: Density ${mat.density_g_cm3} g/cm³, Yield ${mat.yield_strength_mpa} MPa, Max Op. Temp ${mat.max_operating_temp_c}°C, Ref. Cost $${mat.cost_per_kg_usd}/kg.`,
      { size: 10 },
    ),
    para(`Source: ${mat.data_source}. Uncertainty: ${mat.uncertainty_note}`, { size: 9, color: '55627A' }),

    heading('4. Analytical Engineering Check (Not Certified FEA)'),
    para(
      `Safety Factor: ${analytical.factor_of_safety.toFixed(2)}×  |  Peak Stress: ${analytical.max_bending_stress_mpa} MPa  |  Est. Deflection: ${analytical.estimated_deflection_mm} mm  |  1st Mode Vib.: ${analytical.natural_frequency_hz} Hz  |  Thermal Margin: ${analytical.thermal_margin_c}°C`,
      { size: 10, bold: true },
    ),
    para(`Method: ${analytical.formula_label}. ${analytical.provenance_note}`, { size: 9, color: '55627A' }),
    ...analytical.dfm_findings.map((f) => bullet(`DFM: ${f}`)),
    ...analytical.geometric_conflicts.map((g) => bullet(`Conflict: ${g}`)),

    heading('5. Manufacturing Cost & Batch Estimates'),
    para(
      `Unit Cost: $${cost.unit_total_usd.toFixed(2)} (Material $${cost.material_cost_usd.toFixed(2)}, Machine $${cost.machine_time_usd.toFixed(2)}, Post-Process $${cost.post_processing_usd.toFixed(2)}, Overhead $${cost.overhead_usd.toFixed(2)})  |  Energy: ${cost.energy_kwh_est} kWh est.`,
      { size: 10 },
    ),
    ...cost.batch_tiers.map((t) =>
      bullet(`${t.qty} unit(s): $${t.unit_usd.toFixed(2)}/unit (${t.discount_pct}% discount) — Total $${t.total_usd.toFixed(2)}`),
    ),

    heading('6. Process Sequence & Robotic Workcell'),
    ...plan.process_sequence.map((s) => bullet(s)),
    ...plan.robotic_instructions.map((r) => bullet(`Robot: ${r}`)),

    heading('7. Safety Warnings & Quality Gates'),
    ...plan.safety_notes.map((s) => bullet(`Safety: ${s}`)),
    ...plan.quality_checks.map((q) => bullet(`QC: ${q}`)),

    para(
      'Prototype engineering deliverable generated by Infinity Fabricator (Cloud Dynasty). Obtain qualified engineering review before physical production.',
      { size: 8.5, color: '667085', spaceAfter: 40 },
    ),
  ];

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${blocks.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  return createStoreZip([
    { name: '[Content_Types].xml', data: encoder.encode(contentTypes) },
    { name: '_rels/.rels', data: encoder.encode(rootRels) },
    { name: 'word/document.xml', data: encoder.encode(documentXml) },
  ]);
}
