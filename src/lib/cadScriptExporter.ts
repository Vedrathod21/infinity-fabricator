import type { ComponentSpec, FabricationResult } from './models.ts';

function sanitizeIdent(name: string, fallback: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned ? (/^[0-9]/.test(cleaned) ? `part_${cleaned}` : cleaned) : fallback;
}

function escapePyString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ');
}

function escapeScadComment(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').replace(/\*\//g, '* /');
}

function getDims(comp: ComponentSpec): { l: number; w: number; h: number; wall: number; teeth: number } {
  const d = comp.dimensions_mm;
  const l = Math.max(4, Number(d.length ?? d.outer_diameter ?? d.diameter ?? d.width ?? 60));
  const w = Math.max(4, Number(d.width ?? d.outer_diameter ?? d.diameter ?? l));
  const h = Math.max(2, Number(d.height ?? d.thickness ?? d.depth ?? 20));
  const wall = Math.max(1.2, Math.min(Math.min(l, w) * 0.35, Number(comp.cad?.wall_thickness_mm ?? 2.8)));
  const teeth = Math.max(8, Math.min(80, Math.round(comp.cad?.teeth_count ?? 18)));
  return { l, w, h, wall, teeth };
}

/**
 * Generates an executable OpenSCAD (.scad) parametric script representing the
 * assembly's bounding shapes, hollow enclosures, lids, brackets, and gears.
 * Clearly marks output as a parametric script requiring local OpenSCAD compilation.
 */
export function exportOpenScadScript(result: FabricationResult): string {
  const { design } = result;
  const lines: string[] = [
    `// INFINITY FABRICATOR — Parametric OpenSCAD Script`,
    `// Design: ${escapeScadComment(design.title)} (ID: ${escapeScadComment(design.design_id)})`,
    `// Brand: ${escapeScadComment(result.brand)} | Units: millimeters (mm)`,
    `// NOTE: Script generated from parametric specs. Verify tolerances and wall`,
    `//       thickness in OpenSCAD / CAD prior to physical manufacturing.`,
    ``,
    `$fn = 48;`,
    ``,
    `module rounded_box(l, w, h, r=2) {`,
    `  rc = min(r, min(l, w) * 0.25);`,
    `  linear_extrude(height=h)`,
    `    offset(r=rc) offset(delta=-rc)`,
    `      square([l, w], center=true);`,
    `}`,
    ``,
  ];

  design.components.forEach((comp, idx) => {
    const id = sanitizeIdent(comp.name, `component_${idx + 1}`);
    const { l, w, h, wall, teeth } = getDims(comp);
    const [ox, oy, oz] = comp.cad?.offset_mm ?? [0, 0, 0];
    const shape = comp.cad?.shape ?? 'base_plate';

    lines.push(`// [${idx + 1}] ${escapeScadComment(comp.name)} (${comp.material}, ${comp.process}, qty ${comp.quantity})`);
    lines.push(`module ${id}() {`);
    lines.push(`  translate([${ox.toFixed(2)}, ${oy.toFixed(2)}, ${oz.toFixed(2)}]) {`);

    if (shape === 'enclosure_shell' || shape === 'pcb_tray') {
      const innerL = Math.max(2, l - wall * 2);
      const innerW = Math.max(2, w - wall * 2);
      const innerH = Math.max(1, h - wall);
      lines.push(`    difference() {`);
      lines.push(`      rounded_box(${l.toFixed(2)}, ${w.toFixed(2)}, ${h.toFixed(2)}, ${(wall * 0.9).toFixed(2)});`);
      lines.push(`      translate([0, 0, ${wall.toFixed(2)}])`);
      lines.push(`        rounded_box(${innerL.toFixed(2)}, ${innerW.toFixed(2)}, ${(innerH + 0.2).toFixed(2)}, ${(wall * 0.5).toFixed(2)});`);
      lines.push(`    }`);
    } else if (shape === 'spur_gear') {
      const outerR = Math.max(6, Math.min(l, w) / 2);
      const rootR = outerR * 0.86;
      const boreR = Math.max(1.5, outerR * 0.22);
      lines.push(`    difference() {`);
      lines.push(`      union() {`);
      lines.push(`        cylinder(h=${h.toFixed(2)}, r=${rootR.toFixed(2)});`);
      lines.push(`        for (i = [0:${teeth - 1}]) {`);
      lines.push(`          rotate([0, 0, i * (360 / ${teeth})])`);
      lines.push(`            translate([${rootR.toFixed(2)}, 0, ${(h / 2).toFixed(2)}])`);
      lines.push(`              cube([${((outerR - rootR) * 1.45).toFixed(2)}, ${(Math.PI * outerR / teeth * 0.72).toFixed(2)}, ${h.toFixed(2)}], center=true);`);
      lines.push(`        }`);
      lines.push(`      }`);
      lines.push(`      translate([0, 0, -0.5]) cylinder(h=${(h + 1).toFixed(2)}, r=${boreR.toFixed(2)});`);
      lines.push(`    }`);
    } else if (shape === 'l_bracket') {
      lines.push(`    union() {`);
      lines.push(`      translate([0, 0, ${(wall / 2).toFixed(2)}]) cube([${l.toFixed(2)}, ${w.toFixed(2)}, ${wall.toFixed(2)}], center=true);`);
      lines.push(`      translate([0, ${(-(w - wall) / 2).toFixed(2)}, ${(h / 2).toFixed(2)}]) cube([${l.toFixed(2)}, ${wall.toFixed(2)}, ${h.toFixed(2)}], center=true);`);
      lines.push(`    }`);
    } else if (shape === 'cylinder_hub' || shape === 'pendant_medallion') {
      const r = Math.max(4, Math.min(l, w) / 2);
      lines.push(`    cylinder(h=${h.toFixed(2)}, r=${r.toFixed(2)});`);
    } else {
      lines.push(`    rounded_box(${l.toFixed(2)}, ${w.toFixed(2)}, ${h.toFixed(2)}, ${Math.min(3, wall).toFixed(2)});`);
    }

    lines.push(`  }`);
    lines.push(`}`);
    lines.push(``);
  });

  lines.push(`// Full Assembly`);
  lines.push(`union() {`);
  design.components.forEach((comp, idx) => {
    lines.push(`  ${sanitizeIdent(comp.name, `component_${idx + 1}`)}();`);
  });
  lines.push(`}`);
  return lines.join('\n');
}

/**
 * Generates a runnable Python CadQuery B-Rep script (.py) to export exact
 * STEP and IGES solids via OpenCASCADE in a local Python environment.
 */
export function exportCadQueryScript(result: FabricationResult): string {
  const { design } = result;
  const safeFile = sanitizeIdent(design.design_id, 'infinity_design');
  const lines: string[] = [
    `"""`,
    `INFINITY FABRICATOR — Executable CadQuery B-Rep Export Script`,
    `Design: ${escapePyString(design.title)} (ID: ${escapePyString(design.design_id)})`,
    `Units: millimeters (mm) | Output: STEP (${safeFile}.step) & IGES (${safeFile}.iges)`,
    ``,
    `Usage (requires Python + CadQuery installed locally):`,
    `    pip install cadquery`,
    `    python ${safeFile}_cadquery.py`,
    `"""`,
    `import cadquery as cq`,
    ``,
    `assy = cq.Assembly(name="${escapePyString(design.title)}")`,
    ``,
  ];

  design.components.forEach((comp, idx) => {
    const varName = sanitizeIdent(comp.name, `part_${idx + 1}`);
    const { l, w, h, wall } = getDims(comp);
    const [ox, oy, oz] = comp.cad?.offset_mm ?? [0, 0, 0];
    const shape = comp.cad?.shape ?? 'base_plate';

    lines.push(`# [${idx + 1}] ${escapePyString(comp.name)} (${comp.material} · ${comp.process})`);
    if (shape === 'enclosure_shell' || shape === 'pcb_tray') {
      lines.push(
        `${varName} = (`,
        `    cq.Workplane("XY")`,
        `    .box(${l.toFixed(2)}, ${w.toFixed(2)}, ${h.toFixed(2)}, centered=(True, True, False))`,
        `    .edges("|Z").fillet(${Math.min(2.5, wall * 0.7).toFixed(2)})`,
        `    .faces(">Z").shell(${(-wall).toFixed(2)})`,
        `)`,
      );
    } else if (shape === 'cylinder_hub' || shape === 'pendant_medallion' || shape === 'spur_gear') {
      const r = Math.max(4, Math.min(l, w) / 2);
      const bore = Math.max(1.5, r * 0.22);
      lines.push(
        `${varName} = (`,
        `    cq.Workplane("XY")`,
        `    .circle(${r.toFixed(2)})`,
        `    .extrude(${h.toFixed(2)})`,
        shape === 'spur_gear'
          ? `    .faces(">Z").workplane().hole(${(bore * 2).toFixed(2)})`
          : `    .edges(">Z").chamfer(${Math.min(1.0, h * 0.15).toFixed(2)})`,
        `)`,
      );
    } else if (shape === 'l_bracket') {
      lines.push(
        `${varName} = (`,
        `    cq.Workplane("XY")`,
        `    .box(${l.toFixed(2)}, ${w.toFixed(2)}, ${wall.toFixed(2)}, centered=(True, True, False))`,
        `    .union(`,
        `        cq.Workplane("XY")`,
        `        .transformed(offset=(0, ${(-(w - wall) / 2).toFixed(2)}, 0))`,
        `        .box(${l.toFixed(2)}, ${wall.toFixed(2)}, ${h.toFixed(2)}, centered=(True, True, False))`,
        `    )`,
        `)`,
      );
    } else {
      lines.push(
        `${varName} = (`,
        `    cq.Workplane("XY")`,
        `    .box(${l.toFixed(2)}, ${w.toFixed(2)}, ${h.toFixed(2)}, centered=(True, True, False))`,
        `    .edges("|Z").fillet(${Math.min(2.0, Math.min(l, w) * 0.1).toFixed(2)})`,
        `)`,
      );
    }
    lines.push(
      `assy.add(${varName}, name="${escapePyString(comp.name)}", loc=cq.Location((${ox.toFixed(2)}, ${oy.toFixed(2)}, ${oz.toFixed(2)})))`,
      ``,
    );
  });

  lines.push(
    `assy.export("${safeFile}.step")`,
    `assy.toCompound().exportIges("${safeFile}.iges")`,
    `print("Exported ${safeFile}.step and ${safeFile}.iges")`,
  );
  return lines.join('\n');
}
