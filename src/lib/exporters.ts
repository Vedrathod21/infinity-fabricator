import type { FabricationResult } from './models.ts';

export function exportJson(result: FabricationResult): string {
  return JSON.stringify(result, null, 2);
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
