import type { FabricationResult } from './models.ts';
import { calculateCostBreakdown, runAnalyticalEvaluation } from './engineeringPhysics.ts';
import { createStoreZip, escapeXml } from './zipStore.ts';

type CellVal = string | number;

function colLetter(idx: number): string {
  let n = idx;
  let s = '';
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

function neutralizeFormula(str: string): string {
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

function buildSheetXml(rows: CellVal[][]): string {
  const rowXml = rows
    .map((row, rIdx) => {
      const cells = row
        .map((val, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}" t="n"><v>${val}</v></c>`;
          }
          const safe = escapeXml(neutralizeFormula(String(val ?? '')));
          return `<c r="${ref}" t="inlineStr"><is><t>${safe}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('\n    ');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    ${rowXml}
  </sheetData>
</worksheet>`;
}

/**
 * Generates a real multi-sheet OOXML Excel workbook (.xlsx) using pure TS
 * PKZIP STORE packaging — opens in Excel, LibreOffice Calc, and Google Sheets.
 */
export function exportXlsxWorkbook(result: FabricationResult): Uint8Array {
  const encoder = new TextEncoder();
  const analytical = runAnalyticalEvaluation(result);
  const cost = calculateCostBreakdown(result);
  const dims = result.design.overall_dimensions_mm;

  const overviewRows: CellVal[][] = [
    ['Field', 'Value'],
    ['Project', 'Infinity Fabricator - Cloud Dynasty'],
    ['Design ID', result.design.design_id],
    ['Title', result.design.title],
    ['Original Idea', result.idea],
    ['Engine Source', result.engine_source === 'gemini-ai' ? 'Gemini AI' : 'Parametric Core'],
    ['Complexity', result.design.complexity],
    ['Length (mm)', Number((dims.length ?? 0).toFixed(1))],
    ['Width (mm)', Number((dims.width ?? 0).toFixed(1))],
    ['Height (mm)', Number((dims.height ?? 0).toFixed(1))],
    ['Component Count', result.design.components.length],
    ['Est. Build Time (h)', result.plan.estimated_total_time_hours],
    ['Est. Energy (kWh)', cost.energy_kwh_est],
    ['Analytical Safety Factor', analytical.factor_of_safety],
    ['Peak Bending Stress (MPa)', analytical.max_bending_stress_mpa],
    ['Est. Deflection (mm)', analytical.estimated_deflection_mm],
    ['Fundamental Mode Est. (Hz)', analytical.natural_frequency_hz],
    ['Thermal Margin (C)', analytical.thermal_margin_c],
    ['DFA Score (/100)', analytical.dfa_score],
    ['Provenance', analytical.provenance_note],
  ];

  const bomRows: CellVal[][] = [
    ['Order', 'Component', 'Material', 'Process', 'Qty', 'Dimensions (mm)', 'Printable', 'CAD Shape', 'Description'],
    ...result.design.components.map((c) => [
      c.assembly_order,
      c.name,
      c.material,
      c.process,
      c.quantity,
      Object.entries(c.dimensions_mm)
        .map(([k, v]) => `${k}=${v}`)
        .join(' '),
      c.printable ? 'Yes' : 'No',
      c.cad?.shape ?? 'standard',
      c.description,
    ]),
  ];

  const costRows: CellVal[][] = [
    ['Cost Item', 'Amount (USD)', '', 'Batch Quantity', 'Discount (%)', 'Unit Cost (USD)', 'Batch Total (USD)'],
    ['Raw Material', cost.material_cost_usd, '', cost.batch_tiers[0].qty, cost.batch_tiers[0].discount_pct, cost.batch_tiers[0].unit_usd, cost.batch_tiers[0].total_usd],
    ['Machine Time', cost.machine_time_usd, '', cost.batch_tiers[1].qty, cost.batch_tiers[1].discount_pct, cost.batch_tiers[1].unit_usd, cost.batch_tiers[1].total_usd],
    ['Post-Processing & Assembly', cost.post_processing_usd, '', cost.batch_tiers[2].qty, cost.batch_tiers[2].discount_pct, cost.batch_tiers[2].unit_usd, cost.batch_tiers[2].total_usd],
    ['Overhead & Consumables', cost.overhead_usd, '', cost.batch_tiers[3].qty, cost.batch_tiers[3].discount_pct, cost.batch_tiers[3].unit_usd, cost.batch_tiers[3].total_usd],
    ['Unit Total (USD)', cost.unit_total_usd, '', '', '', '', ''],
    ['', '', '', '', '', '', ''],
    ['Material Breakdown', 'Mass (g)', 'Est. Cost (USD)', 'Supplier Hint'],
    ...result.plan.materials.map((m) => [m.material, m.quantity_grams, m.estimated_cost_usd, m.supplier_hint]),
  ];

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Overview" sheetId="1" r:id="rId1"/>
    <sheet name="BOM" sheetId="2" r:id="rId2"/>
    <sheet name="Cost &amp; Batch" sheetId="3" r:id="rId3"/>
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
</Relationships>`;

  return createStoreZip([
    { name: '[Content_Types].xml', data: encoder.encode(contentTypes) },
    { name: '_rels/.rels', data: encoder.encode(rootRels) },
    { name: 'xl/workbook.xml', data: encoder.encode(workbook) },
    { name: 'xl/_rels/workbook.xml.rels', data: encoder.encode(workbookRels) },
    { name: 'xl/worksheets/sheet1.xml', data: encoder.encode(buildSheetXml(overviewRows)) },
    { name: 'xl/worksheets/sheet2.xml', data: encoder.encode(buildSheetXml(bomRows)) },
    { name: 'xl/worksheets/sheet3.xml', data: encoder.encode(buildSheetXml(costRows)) },
  ]);
}
