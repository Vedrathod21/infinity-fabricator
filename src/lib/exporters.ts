import type { FabricationResult } from './models.ts';

function sanitizeCsvCell(val: string | number): string {
  const s = String(val);
  // Neutralize spreadsheet formula injection characters
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportJson(result: FabricationResult): string {
  return JSON.stringify(result, null, 2);
}

export function exportCsvBom(result: FabricationResult): string {
  const headers = [
    'Design ID',
    'Assembly Order',
    'Component',
    'Material',
    'Process',
    'Quantity',
    'Dimensions (mm)',
    'CAD Shape',
    'Printable',
    'Description',
  ];
  const rows = result.design.components.map((c) => {
    const dims = Object.entries(c.dimensions_mm)
      .map(([k, v]) => `${k}=${v}`)
      .join(' ');
    return [
      result.design.design_id,
      c.assembly_order,
      c.name,
      c.material,
      c.process,
      c.quantity,
      dims,
      c.cad?.shape ?? 'standard',
      c.printable ? 'Yes' : 'No',
      c.description,
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  const materialSummary = result.plan.materials.map((m) =>
    [
      result.design.design_id,
      'MATERIAL',
      m.material,
      m.material,
      '',
      `${m.quantity_grams}g`,
      '',
      '',
      '',
      `Est. $${m.estimated_cost_usd.toFixed(2)} — ${m.supplier_hint}`,
    ]
      .map(sanitizeCsvCell)
      .join(','),
  );

  return [headers.map(sanitizeCsvCell).join(','), ...rows, ...materialSummary].join('\n');
}

export function exportDxfDrawing(result: FabricationResult): string {
  const L = Math.max(10, result.design.overall_dimensions_mm.length ?? 100);
  const W = Math.max(10, result.design.overall_dimensions_mm.width ?? 80);
  const H = Math.max(5, result.design.overall_dimensions_mm.height ?? 40);
  const gap = Math.max(20, Math.round(Math.max(L, W, H) * 0.35));

  const lines: string[] = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$ACADVER',
    '1', 'AC1009',
    '9', '$INSUNITS',
    '70', '4',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
  ];

  const addLine = (x1: number, y1: number, x2: number, y2: number, layer = 'OUTLINE') => {
    lines.push(
      '0', 'LINE',
      '8', layer,
      '10', x1.toFixed(3),
      '20', y1.toFixed(3),
      '30', '0.0',
      '11', x2.toFixed(3),
      '21', y2.toFixed(3),
      '31', '0.0',
    );
  };

  const addRect = (x: number, y: number, w: number, h: number, layer = 'OUTLINE') => {
    addLine(x, y, x + w, y, layer);
    addLine(x + w, y, x + w, y + h, layer);
    addLine(x + w, y + h, x, y + h, layer);
    addLine(x, y + h, x, y, layer);
  };

  const addText = (x: number, y: number, h: number, text: string, layer = 'ANNOTATIONS') => {
    lines.push(
      '0', 'TEXT',
      '8', layer,
      '10', x.toFixed(3),
      '20', y.toFixed(3),
      '30', '0.0',
      '40', h.toFixed(2),
      '1', text.replace(/[\r\n]/g, ' ').slice(0, 60),
    );
  };

  const addCircle = (cx: number, cy: number, r: number, layer = 'COMPONENTS') => {
    lines.push(
      '0', 'CIRCLE',
      '8', layer,
      '10', cx.toFixed(3),
      '20', cy.toFixed(3),
      '30', '0.0',
      '40', r.toFixed(3),
    );
  };

  // Top view (L x W)
  addRect(0, 0, L, W, 'OUTLINE');
  addText(0, W + 6, 4.5, `TOP VIEW (${L.toFixed(1)} x ${W.toFixed(1)} mm)`);
  // Centerlines
  addLine(-5, W / 2, L + 5, W / 2, 'CENTER');
  addLine(L / 2, -5, L / 2, W + 5, 'CENTER');

  // Corner mounting holes
  const inset = Math.min(L, W) * 0.1;
  const hr = Math.max(1.6, Math.min(L, W) * 0.03);
  addCircle(inset, inset, hr);
  addCircle(L - inset, inset, hr);
  addCircle(L - inset, W - inset, hr);
  addCircle(inset, W - inset, hr);

  // Front view (L x H) below top view
  const frontY = -(H + gap);
  addRect(0, frontY, L, H, 'OUTLINE');
  addText(0, frontY + H + 6, 4.5, `FRONT VIEW (${L.toFixed(1)} x ${H.toFixed(1)} mm)`);

  // Right view (W x H) right of front view
  const rightX = L + gap;
  addRect(rightX, frontY, W, H, 'OUTLINE');
  addText(rightX, frontY + H + 6, 4.5, `RIGHT VIEW (${W.toFixed(1)} x ${H.toFixed(1)} mm)`);

  // Title annotation
  addText(0, frontY - 14, 5, `${result.design.title} | ID: ${result.design.design_id} | Cloud Dynasty`);

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n');
}

export function exportSvgDrawing(result: FabricationResult): string {
  const L = Math.max(10, result.design.overall_dimensions_mm.length ?? 100);
  const W = Math.max(10, result.design.overall_dimensions_mm.width ?? 80);
  const H = Math.max(5, result.design.overall_dimensions_mm.height ?? 40);

  const canvasW = 920;
  const canvasH = 620;
  const scale = Math.min(260 / Math.max(L, W), 150 / Math.max(H, W * 0.6));
  const topW = L * scale;
  const topH = W * scale;
  const frontH = H * scale;
  const rightW = W * scale;

  const topX = 90;
  const topY = 95;
  const frontX = 90;
  const frontY = topY + topH + 75;
  const rightX = frontX + topW + 90;
  const rightY = frontY;

  const mat = escapeXml(result.design.components[0]?.material ?? 'PLA');
  const title = escapeXml(result.design.title);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasW} ${canvasH}" width="${canvasW}" height="${canvasH}">
  <rect width="${canvasW}" height="${canvasH}" fill="#080c15"/>
  <rect x="20" y="20" width="${canvasW - 40}" height="${canvasH - 40}" fill="none" stroke="#315D91" stroke-width="1.5"/>

  <!-- Top View -->
  <text x="${topX}" y="${topY - 18}" fill="#C8A96B" font-family="monospace" font-size="12">TOP VIEW (X-Z PLANE)</text>
  <rect x="${topX}" y="${topY}" width="${topW.toFixed(1)}" height="${topH.toFixed(1)}" fill="#0e1729" stroke="#dce2ee" stroke-width="1.8" rx="4"/>
  <line x1="${topX - 18}" y1="${(topY + topH / 2).toFixed(1)}" x2="${(topX + topW + 18).toFixed(1)}" y2="${(topY + topH / 2).toFixed(1)}" stroke="#C8A96B" stroke-width="0.7" stroke-dasharray="6,4"/>
  <line x1="${(topX + topW / 2).toFixed(1)}" y1="${topY - 10}" x2="${(topX + topW / 2).toFixed(1)}" y2="${(topY + topH + 14).toFixed(1)}" stroke="#C8A96B" stroke-width="0.7" stroke-dasharray="6,4"/>
  <text x="${(topX + topW / 2).toFixed(1)}" y="${(topY + topH + 26).toFixed(1)}" text-anchor="middle" fill="#98a8c2" font-family="monospace" font-size="11">${L.toFixed(1)} mm</text>
  <text x="${topX - 14}" y="${(topY + topH / 2).toFixed(1)}" text-anchor="end" fill="#98a8c2" font-family="monospace" font-size="11">${W.toFixed(1)}</text>

  <!-- Front View -->
  <text x="${frontX}" y="${frontY - 18}" fill="#C8A96B" font-family="monospace" font-size="12">FRONT VIEW (X-Y PLANE)</text>
  <rect x="${frontX}" y="${frontY}" width="${topW.toFixed(1)}" height="${frontH.toFixed(1)}" fill="#0e1729" stroke="#dce2ee" stroke-width="1.8" rx="2"/>
  <text x="${(frontX + topW / 2).toFixed(1)}" y="${(frontY + frontH + 22).toFixed(1)}" text-anchor="middle" fill="#98a8c2" font-family="monospace" font-size="11">${L.toFixed(1)} mm</text>
  <text x="${frontX - 14}" y="${(frontY + frontH / 2).toFixed(1)}" text-anchor="end" fill="#98a8c2" font-family="monospace" font-size="11">${H.toFixed(1)}</text>

  <!-- Right View -->
  <text x="${rightX}" y="${rightY - 18}" fill="#C8A96B" font-family="monospace" font-size="12">RIGHT VIEW (Z-Y PLANE)</text>
  <rect x="${rightX}" y="${rightY}" width="${rightW.toFixed(1)}" height="${frontH.toFixed(1)}" fill="#0e1729" stroke="#dce2ee" stroke-width="1.8" rx="2"/>
  <text x="${(rightX + rightW / 2).toFixed(1)}" y="${(rightY + frontH + 22).toFixed(1)}" text-anchor="middle" fill="#98a8c2" font-family="monospace" font-size="11">${W.toFixed(1)} mm</text>

  <!-- Title Block -->
  <rect x="520" y="480" width="380" height="120" fill="#0b1120" stroke="#315D91" stroke-width="1.2"/>
  <line x1="520" y1="520" x2="900" y2="520" stroke="#1f2c48" stroke-width="1"/>
  <line x1="520" y1="560" x2="900" y2="560" stroke="#1f2c48" stroke-width="1"/>
  <text x="536" y="505" fill="#C8A96B" font-family="Georgia, serif" font-size="16" font-weight="bold">INFINITY FABRICATOR — CLOUD DYNASTY</text>
  <text x="536" y="544" fill="#f1f4fa" font-family="monospace" font-size="12">${title.slice(0, 38)}</text>
  <text x="536" y="584" fill="#98a8c2" font-family="monospace" font-size="11">ID: ${escapeXml(String(result.design.design_id))}  |  MAT: ${mat}  |  PARTS: ${result.design.components.length}  |  UNITS: mm</text>

  <!-- Disclaimer -->
  <text x="40" y="584" fill="#6f809c" font-family="monospace" font-size="10">PROTOTYPE ORTHOGRAPHIC PROJECTION — VERIFY TOLERANCES BEFORE FABRICATION</text>
</svg>`;
}

export function exportMarkdown(result: FabricationResult): string {
  const d = result.design;
  const s = result.simulation;
  const p = result.plan;

  const lines: string[] = [
    `# ${d.title}`,
    '',
    `**Cloud Dynasty — Infinity Fabricator**  `,
    `*Beyond Boundaries. Beyond Time.*`,
    '',
    `**Design ID:** \`${d.design_id}\`  `,
    `**Engine:** ${result.engine_source === 'gemini-ai' ? 'Gemini AI' : 'Parametric Core'}  `,
    `**Generated:** ${result.generated_at}Z  `,
    `**Status:** ${result.status}`,
    '',
    '## Original Idea',
    '',
    `> ${result.idea}`,
    '',
    '## Design Summary',
    '',
    `- **Complexity:** ${d.complexity}`,
    `- **Overall dimensions (mm):** ${JSON.stringify(d.overall_dimensions_mm)}`,
    `- **Estimated print/process time:** ${d.estimated_print_time_hours} h`,
    `- **Estimated material cost:** $${d.estimated_total_cost_usd.toFixed(2)}`,
    '',
    '### Design Notes',
    '',
  ];

  for (const n of d.design_notes) {
    lines.push(`- ${n}`);
  }

  lines.push('', '## Components', '');
  for (const c of d.components) {
    lines.push(`### ${c.name}`);
    lines.push(`- Description: ${c.description}`);
    lines.push(`- Material: ${c.material}`);
    lines.push(`- Process: ${c.process}`);
    lines.push(`- Dimensions (mm): ${JSON.stringify(c.dimensions_mm)}`);
    lines.push(`- Quantity: ${c.quantity}`);
    lines.push(`- Assembly order: ${c.assembly_order}`);
    if (c.cad) {
      lines.push(`- CAD geometry: ${c.cad.shape}`);
    }
    lines.push('');
  }

  lines.push(
    '## Simulation Insights',
    '',
    `- Structural integrity score: **${s.structural_integrity_score.toFixed(2)}**`,
    `- Thermal risk: ${s.thermal_risk}`,
    `- Simulation confidence: ${s.simulation_confidence.toFixed(2)}`,
  );
  if (s.safety_factor !== undefined) {
    lines.push(`- Static safety factor estimate: ${s.safety_factor.toFixed(2)}×`);
  }
  if (s.max_temp_c !== undefined) {
    lines.push(`- Continuous thermal limit: ~${s.max_temp_c}°C`);
  }
  if (s.load_path_summary) {
    lines.push(`- Load path: ${s.load_path_summary}`);
  }
  lines.push('');

  if (s.stress_hotspots.length > 0) {
    lines.push('### Stress Hotspots');
    for (const h of s.stress_hotspots) {
      lines.push(`- ${h}`);
    }
    lines.push('');
  }

  lines.push('### Recommendations');
  for (const r of s.recommendations) {
    lines.push(`- ${r}`);
  }

  lines.push('', '## Manufacturing Plan', '', '### Materials');
  for (const m of p.materials) {
    lines.push(
      `- **${m.material}**: ${m.quantity_grams} g ≈ $${m.estimated_cost_usd.toFixed(2)} (${m.supplier_hint})`,
    );
  }

  lines.push('', '### Process Sequence');
  for (const step of p.process_sequence) {
    lines.push(`- ${step}`);
  }

  lines.push('', '### G-code / Slice Hints');
  for (const g of p.gcode_hints) {
    lines.push(`- ${g}`);
  }

  lines.push('', '### Robotic Guidance');
  for (const r of p.robotic_instructions) {
    lines.push(`- ${r}`);
  }

  lines.push('', '### Safety');
  for (const snote of p.safety_notes) {
    lines.push(`- ${snote}`);
  }

  lines.push('', '### Quality Checks');
  for (const q of p.quality_checks) {
    lines.push(`- ${q}`);
  }

  lines.push(
    '',
    '---',
    '',
    `**Total estimated cost:** $${p.estimated_total_cost_usd.toFixed(2)}  `,
    `**Total estimated time:** ${p.estimated_total_time_hours} h`,
    '',
    '*This is a generative prototype package produced by Infinity Fabricator. It does not constitute certified engineering, safety, or manufacturing approval.*',
    '',
    '**Cloud Dynasty** · Built on Vision. United by Purpose. Defined by Infinity.',
  );

  return lines.join('\n');
}

export function exportManufacturingSummary(result: FabricationResult): string {
  const lines: string[] = [
    'INFINITY FABRICATOR — MANUFACTURING SUMMARY',
    'Cloud Dynasty | Beyond Boundaries. Beyond Time.',
    '='.repeat(60),
    `Design ID : ${result.design.design_id}`,
    `Title     : ${result.design.title}`,
    `Idea      : ${result.idea}`,
    '',
    'MATERIALS',
    '-'.repeat(40),
  ];

  for (const m of result.plan.materials) {
    lines.push(
      `  ${m.material.padEnd(15)} ${m.quantity_grams.toFixed(1).padStart(8)} g   $${m.estimated_cost_usd.toFixed(2).padStart(7)}`,
    );
  }

  lines.push(
    '',
    `TOTAL COST (approx): $${result.plan.estimated_total_cost_usd.toFixed(2)}`,
    `TOTAL TIME (approx): ${result.plan.estimated_total_time_hours.toFixed(1)} h`,
    '',
    'PROCESS SEQUENCE',
    '-'.repeat(40),
  );

  for (const step of result.plan.process_sequence) {
    lines.push(`  ${step}`);
  }

  lines.push('', 'SAFETY NOTES');
  for (const s of result.plan.safety_notes) {
    lines.push(`  • ${s}`);
  }

  lines.push(
    '',
    'END OF SUMMARY',
    'Professional engineering validation required before production.',
  );

  return lines.join('\n');
}

export function exportGcode(result: FabricationResult): string {
  return (
    result.plan.gcode_preview ??
    `; Infinity Fabricator — ${result.design.title}\nG21\nG90\nG28\nM84\n`
  );
}
