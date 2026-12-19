import type { FabricationResult } from './models.ts';
import { calculateCostBreakdown, runAnalyticalEvaluation } from './engineeringPhysics.ts';
import { getMaterialProfile } from './materialDatabase.ts';

function sanitizePdfText(input: string): string {
  // Replace common Unicode symbols with crisp WinAnsi / ASCII equivalents for built-in Helvetica
  return input
    .replace(/[\u2014\u2013]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '-')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00B1/g, '+/-')
    .replace(/\u2248/g, '~')
    .replace(/\u00B0/g, ' deg')
    .replace(/\u00D8/g, 'D')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

class PdfBuilder {
  private pages: string[][] = [];
  private current: string[] = [];
  private y = 740;
  private readonly pageHeight = 792;
  private readonly pageWidth = 612;
  private readonly margin = 46;

  constructor(private readonly docTitle: string, private readonly designId: string) {
    this.newPage(true);
  }

  private newPage(isFirst = false) {
    if (this.current.length > 0) {
      this.pages.push(this.current);
    }
    this.current = [];
    if (isFirst) {
      // Cloud Dynasty midnight navy banner with dynasty gold accent stripe
      this.current.push('0.039 0.055 0.110 rg 0 704 612 88 re f');
      this.current.push('0.784 0.663 0.420 rg 0 700 612 4 re f');
      this.drawText('INFINITY FABRICATOR', this.margin, 756, 10, 'F2', '0.784 0.663 0.420');
      this.drawText(this.docTitle.slice(0, 54), this.margin, 730, 17, 'F2', '0.945 0.957 0.980');
      this.drawText(
        `Cloud Dynasty | Beyond Boundaries. Beyond Time. | Design ID: ${this.designId}`,
        this.margin,
        713,
        8.5,
        'F1',
        '0.67 0.73 0.84',
      );
      this.y = 674;
    } else {
      this.current.push('0.784 0.663 0.420 rg 46 756 520 1.5 re f');
      this.drawText(
        `INFINITY FABRICATOR - ${this.docTitle.slice(0, 48)} (${this.designId})`,
        this.margin,
        763,
        8,
        'F1',
        '0.45 0.50 0.58',
      );
      this.y = 736;
    }
  }

  private ensureSpace(needed: number) {
    if (this.y - needed < 58) {
      this.newPage(false);
    }
  }

  drawText(
    text: string,
    x: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' | 'F3' = 'F1',
    rgb = '0.12 0.15 0.22',
  ) {
    this.current.push(`${rgb} rg BT /${font} ${size} Tf 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${sanitizePdfText(text)}) Tj ET`);
  }

  heading(title: string) {
    this.ensureSpace(34);
    this.y -= 8;
    this.current.push(`0.784 0.663 0.420 rg ${this.margin} ${(this.y - 3).toFixed(1)} 520 1 re f`);
    this.drawText(title.toUpperCase(), this.margin, this.y + 4, 10, 'F2', '0.07 0.11 0.20');
    this.y -= 18;
  }

  paragraph(text: string, size = 9.5, rgb = '0.18 0.22 0.30', maxChars = 96) {
    const lines = wrapText(text, maxChars);
    for (const line of lines) {
      this.ensureSpace(size + 5);
      this.drawText(line, this.margin, this.y, size, 'F1', rgb);
      this.y -= size + 4.5;
    }
  }

  kvRow(pairs: Array<[string, string]>) {
    this.ensureSpace(32);
    const colW = 520 / pairs.length;
    pairs.forEach(([label, val], idx) => {
      const x = this.margin + idx * colW;
      this.drawText(label, x, this.y, 7.5, 'F2', '0.42 0.47 0.56');
      this.drawText(val.slice(0, 28), x, this.y - 12, 10.5, 'F3', '0.07 0.11 0.20');
    });
    this.y -= 28;
  }

  bullet(text: string, size = 9) {
    const lines = wrapText(text, 90);
    lines.forEach((line, idx) => {
      this.ensureSpace(size + 4.5);
      this.drawText(idx === 0 ? `- ${line}` : `  ${line}`, this.margin + 6, this.y, size, 'F1', '0.18 0.22 0.30');
      this.y -= size + 4;
    });
  }

  tableHeader(cols: Array<[string, number]>) {
    this.ensureSpace(22);
    this.current.push(`0.93 0.94 0.96 rg ${this.margin} ${(this.y - 4).toFixed(1)} 520 15 re f`);
    for (const [label, x] of cols) {
      this.drawText(label, x, this.y, 7.5, 'F2', '0.12 0.16 0.25');
    }
    this.y -= 17;
  }

  tableRow(cells: Array<[string, number]>, font: 'F1' | 'F3' = 'F1') {
    this.ensureSpace(15);
    for (const [val, x] of cells) {
      this.drawText(val, x, this.y, 8, font, '0.18 0.22 0.30');
    }
    this.y -= 13.5;
  }

  spacer(px = 6) {
    this.y -= px;
  }

  build(): Uint8Array {
    if (this.current.length > 0) {
      this.pages.push(this.current);
    }

    const totalPages = this.pages.length;
    // Stamp footers on every page
    this.pages.forEach((ops, idx) => {
      ops.push(`0.82 0.85 0.90 rg ${this.margin} 40 520 0.7 re f`);
      ops.push(
        `0.45 0.50 0.58 rg BT /F1 7.5 Tf 1 0 0 1 ${this.margin} 28 Tm (${sanitizePdfText(
          'PROTOTYPE ENGINEERING REPORT - NOT CERTIFIED FOR PRODUCTION WITHOUT QUALIFIED REVIEW',
        )}) Tj ET`,
      );
      ops.push(
        `0.45 0.50 0.58 rg BT /F3 7.5 Tf 1 0 0 1 516 28 Tm (Page ${idx + 1} / ${totalPages}) Tj ET`,
      );
    });

    const objects: string[] = [];
    const addObj = (body: string) => {
      objects.push(body);
      return objects.length;
    };

    const catalogId = addObj('<< /Type /Catalog /Pages 2 0 R >>');
    const pagesId = addObj(''); // filled after page objects are created
    const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
    const fontMonoId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');

    const pageIds: number[] = [];
    for (const ops of this.pages) {
      const stream = ops.join('\n');
      const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${this.pageWidth} ${this.pageHeight}] ` +
          `/Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R /F3 ${fontMonoId} 0 R >> >> ` +
          `/Contents ${contentId} 0 R >>`,
      );
      pageIds.push(pageId);
    }

    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
    void catalogId;

    const encoder = new TextEncoder();
    const chunks: Uint8Array[] = [];
    let offset = 0;

    const pushStr = (s: string) => {
      const bytes = encoder.encode(s);
      chunks.push(bytes);
      offset += bytes.length;
    };

    const pushBytes = (bytes: Uint8Array) => {
      chunks.push(bytes);
      offset += bytes.length;
    };

    pushStr('%PDF-1.4\n');
    pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    const offsets: number[] = [0];
    objects.forEach((body, i) => {
      offsets.push(offset);
      pushStr(`${i + 1} 0 obj\n${body}\nendobj\n`);
    });

    const xrefOffset = offset;
    pushStr(`xref\n0 ${objects.length + 1}\n`);
    pushStr('0000000000 65535 f \n');
    for (let i = 1; i <= objects.length; i++) {
      pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(
      `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
    );

    const out = new Uint8Array(offset);
    let pos = 0;
    for (const c of chunks) {
      out.set(c, pos);
      pos += c.length;
    }
    return out;
  }
}

export function exportPdfReport(result: FabricationResult): Uint8Array {
  const { design, simulation, plan } = result;
  const primaryMat = getMaterialProfile(design.components[0]?.material ?? 'PLA');
  const analytical = runAnalyticalEvaluation(result);
  const cost = calculateCostBreakdown(result);

  const doc = new PdfBuilder(design.title, design.design_id);

  doc.heading('1. Product Overview');
  doc.paragraph(`Original Idea: ${result.idea}`);
  doc.spacer(3);
  const dims = design.overall_dimensions_mm;
  doc.kvRow([
    ['OVERALL SIZE (MM)', `${(dims.length ?? 0).toFixed(0)} x ${(dims.width ?? 0).toFixed(0)} x ${(dims.height ?? 0).toFixed(0)}`],
    ['COMPLEXITY', design.complexity.toUpperCase()],
    ['EST. BUILD TIME', `${plan.estimated_total_time_hours.toFixed(1)} h`],
    ['EST. UNIT COST', `$${cost.unit_total_usd.toFixed(2)}`],
  ]);
  doc.kvRow([
    ['ENGINE SOURCE', result.engine_source === 'gemini-ai' ? 'Gemini AI' : 'Parametric Core'],
    ['COMPONENTS', String(design.components.length)],
    ['PRIMARY MATERIAL', primaryMat.name.slice(0, 22)],
    ['ENERGY EST.', `${cost.energy_kwh_est} kWh`],
  ]);
  doc.paragraph(design.summary, 9);

  doc.heading('2. Component Bill of Materials');
  doc.tableHeader([
    ['ORD', 50],
    ['COMPONENT', 78],
    ['MATERIAL', 248],
    ['PROCESS', 330],
    ['DIMENSIONS (MM)', 440],
    ['QTY', 540],
  ]);
  for (const c of design.components) {
    const dimText = Object.entries(c.dimensions_mm)
      .map(([k, v]) => `${k === 'diameter' ? 'D' : k[0].toUpperCase()}${Number(v).toFixed(0)}`)
      .join(' ');
    doc.tableRow([
      [String(c.assembly_order), 52],
      [c.name.slice(0, 28), 78],
      [c.material.slice(0, 14), 248],
      [c.process.slice(0, 18), 330],
      [dimText.slice(0, 18), 440],
      [String(c.quantity), 542],
    ]);
  }

  doc.heading('3. Primary Material Reference Data');
  doc.kvRow([
    ['DENSITY', `${primaryMat.density_g_cm3} g/cm3`],
    ['YIELD STRENGTH', `${primaryMat.yield_strength_mpa} MPa`],
    ['MAX OP. TEMP', `${primaryMat.max_operating_temp_c} deg C`],
    ['REFERENCE COST', `$${primaryMat.cost_per_kg_usd}/kg`],
  ]);
  doc.paragraph(`Source: ${primaryMat.data_source}. Uncertainty: ${primaryMat.uncertainty_note}`, 8.5, '0.35 0.40 0.48');

  doc.heading('4. Analytical Engineering Check (Not Certified FEA)');
  doc.kvRow([
    ['SAFETY FACTOR', `${analytical.factor_of_safety.toFixed(2)}x`],
    ['PEAK STRESS', `${analytical.max_bending_stress_mpa} MPa`],
    ['DEFLECTION EST.', `${analytical.estimated_deflection_mm} mm`],
    ['THERMAL MARGIN', `${analytical.thermal_margin_c} deg C`],
  ]);
  doc.paragraph(`Method: ${analytical.formula_label}. ${analytical.provenance_note}`, 8.5, '0.35 0.40 0.48');
  if (simulation.stress_hotspots.length > 0) {
    doc.spacer(3);
    for (const h of simulation.stress_hotspots) doc.bullet(`Hotspot: ${h}`);
  }
  if (analytical.dfm_findings.length > 0) {
    for (const f of analytical.dfm_findings) doc.bullet(`DFM: ${f}`);
  }
  if (analytical.geometric_conflicts.length > 0) {
    for (const g of analytical.geometric_conflicts) doc.bullet(`Conflict: ${g}`);
  }

  doc.heading('5. Cost Breakdown & Batch Tiers');
  doc.tableHeader([
    ['COST COMPONENT', 50],
    ['AMOUNT (USD)', 220],
    ['BATCH TIER', 340],
    ['UNIT / TOTAL', 440],
  ]);
  doc.tableRow([
    ['Raw Material', 50],
    [`$${cost.material_cost_usd.toFixed(2)}`, 220],
    [`${cost.batch_tiers[0].qty} unit (${cost.batch_tiers[0].discount_pct}% off)`, 340],
    [`$${cost.batch_tiers[0].unit_usd.toFixed(2)} / $${cost.batch_tiers[0].total_usd.toFixed(2)}`, 440],
  ]);
  doc.tableRow([
    ['Machine Time', 50],
    [`$${cost.machine_time_usd.toFixed(2)}`, 220],
    [`${cost.batch_tiers[1].qty} units (${cost.batch_tiers[1].discount_pct}% off)`, 340],
    [`$${cost.batch_tiers[1].unit_usd.toFixed(2)} / $${cost.batch_tiers[1].total_usd.toFixed(2)}`, 440],
  ]);
  doc.tableRow([
    ['Post-Processing & Assembly', 50],
    [`$${cost.post_processing_usd.toFixed(2)}`, 220],
    [`${cost.batch_tiers[2].qty} units (${cost.batch_tiers[2].discount_pct}% off)`, 340],
    [`$${cost.batch_tiers[2].unit_usd.toFixed(2)} / $${cost.batch_tiers[2].total_usd.toFixed(2)}`, 440],
  ]);
  doc.tableRow([
    ['Overhead & Consumables', 50],
    [`$${cost.overhead_usd.toFixed(2)}`, 220],
    [`${cost.batch_tiers[3].qty} units (${cost.batch_tiers[3].discount_pct}% off)`, 340],
    [`$${cost.batch_tiers[3].unit_usd.toFixed(2)} / $${cost.batch_tiers[3].total_usd.toFixed(2)}`, 440],
  ]);

  doc.heading('6. Manufacturing & Robotic Workcell Sequence');
  for (const step of plan.process_sequence) doc.bullet(step);
  doc.spacer(4);
  for (const inst of plan.robotic_instructions) doc.bullet(`Robot: ${inst}`);

  doc.heading('7. Safety Warnings & Quality Gates');
  for (const s of plan.safety_notes) doc.bullet(`Safety: ${s}`);
  doc.spacer(3);
  for (const q of plan.quality_checks) doc.bullet(`QC: ${q}`);

  return doc.build();
}
