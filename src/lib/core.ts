import crypto from 'node:crypto';
import {
  CadShapeType,
  ComplexityLevel,
  MATERIAL_THERMAL_LIMIT_C,
  ManufacturingProcess,
  MaterialType,
} from './models.ts';
import type {
  ComponentSpec,
  DesignSpec,
  FabricationResult,
  ManufacturingPlan,
  MaterialRequirement,
  SimulationResult,
} from './models.ts';

const MATERIAL_KEYWORDS: Array<[MaterialType, string[]]> = [
  [MaterialType.PLA, ['plastic', 'prototype', 'light', 'toy', 'case', 'enclosure', 'pla']],
  [MaterialType.ABS, ['durable', 'abs', 'impact', 'housing']],
  [MaterialType.PETG, ['petg', 'food', 'transparent', 'chemical', 'weatherproof', 'outdoor']],
  [MaterialType.NYLON, ['nylon', 'flexible', 'gear', 'strong']],
  [MaterialType.RESIN, ['resin', 'detail', 'jewelry', 'fine', 'pendant']],
  [MaterialType.ALUMINUM, ['aluminum', 'aluminium', 'metal', 'lightweight metal']],
  [MaterialType.STEEL, ['steel', 'heavy', 'structural', 'frame']],
  [MaterialType.CARBON_FIBER, ['carbon', 'fiber', 'lightweight strong', 'aerospace', 'drone']],
  [MaterialType.WOOD, ['wood', 'wooden', 'organic']],
  [MaterialType.TITANIUM, ['titanium', 'medical', 'premium']],
];

const PROCESS_MAP: Partial<Record<MaterialType, ManufacturingProcess>> = {
  [MaterialType.PLA]: ManufacturingProcess.FDM_3D_PRINT,
  [MaterialType.ABS]: ManufacturingProcess.FDM_3D_PRINT,
  [MaterialType.PETG]: ManufacturingProcess.FDM_3D_PRINT,
  [MaterialType.NYLON]: ManufacturingProcess.FDM_3D_PRINT,
  [MaterialType.RESIN]: ManufacturingProcess.SLA_3D_PRINT,
  [MaterialType.ALUMINUM]: ManufacturingProcess.CNC_MILLING,
  [MaterialType.STEEL]: ManufacturingProcess.CNC_MILLING,
  [MaterialType.CARBON_FIBER]: ManufacturingProcess.CNC_MILLING,
  [MaterialType.WOOD]: ManufacturingProcess.LASER_CUT,
  [MaterialType.TITANIUM]: ManufacturingProcess.CNC_MILLING,
};

const COST_PER_GRAM: Record<MaterialType, number> = {
  [MaterialType.PLA]: 0.025,
  [MaterialType.ABS]: 0.03,
  [MaterialType.PETG]: 0.035,
  [MaterialType.NYLON]: 0.06,
  [MaterialType.RESIN]: 0.08,
  [MaterialType.ALUMINUM]: 0.15,
  [MaterialType.STEEL]: 0.08,
  [MaterialType.CARBON_FIBER]: 0.45,
  [MaterialType.WOOD]: 0.02,
  [MaterialType.TITANIUM]: 1.2,
  [MaterialType.CUSTOM]: 0.1,
};

const DENSITY_G_CM3: Record<MaterialType, number> = {
  [MaterialType.PLA]: 1.24,
  [MaterialType.ABS]: 1.04,
  [MaterialType.PETG]: 1.27,
  [MaterialType.NYLON]: 1.15,
  [MaterialType.RESIN]: 1.12,
  [MaterialType.ALUMINUM]: 2.7,
  [MaterialType.STEEL]: 7.85,
  [MaterialType.CARBON_FIBER]: 1.55,
  [MaterialType.WOOD]: 0.65,
  [MaterialType.TITANIUM]: 4.43,
  [MaterialType.CUSTOM]: 1.2,
};

function shortId(): string {
  return crypto.randomUUID().slice(0, 8);
}

function round(val: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

export function buildGcodePreview(design: DesignSpec, material: MaterialType): string {
  const isFdm =
    material === MaterialType.PLA ||
    material === MaterialType.ABS ||
    material === MaterialType.PETG ||
    material === MaterialType.NYLON;

  if (!isFdm) {
    return [
      `; Cloud Dynasty — Infinity Fabricator Toolpath Preview`,
      `; Design: ${design.title} (${design.design_id})`,
      `; Primary Material: ${material}`,
      `G21 ; Set units to millimeters`,
      `G90 ; Absolute positioning`,
      `G17 ; XY plane selection`,
      `M03 S12000 ; Spindle clockwise 12000 RPM`,
      `G00 Z15.000 ; Safe retract height`,
      `G00 X0.000 Y0.000 ; Move to workpiece origin`,
      `G01 Z-2.000 F240 ; Plunge roughing pass`,
      `G01 X${design.overall_dimensions_mm.length?.toFixed(1) ?? '80.0'} F800`,
      `G01 Y${design.overall_dimensions_mm.width?.toFixed(1) ?? '60.0'}`,
      `G01 X0.000`,
      `G01 Y0.000`,
      `G00 Z25.000 ; Clearance height`,
      `M05 ; Spindle stop`,
      `M30 ; End of program`,
    ].join('\n');
  }

  const nozzleTemp =
    material === MaterialType.PLA
      ? 205
      : material === MaterialType.PETG
        ? 235
        : material === MaterialType.ABS
          ? 245
          : 255;
  const bedTemp =
    material === MaterialType.PLA
      ? 60
      : material === MaterialType.PETG
        ? 75
        : material === MaterialType.ABS
          ? 100
          : 85;
  const len = (design.overall_dimensions_mm.length ?? 100) / 2;
  const wid = (design.overall_dimensions_mm.width ?? 80) / 2;

  return [
    `; Cloud Dynasty — Infinity Fabricator Slice Preview`,
    `; Design: ${design.title} (${design.design_id})`,
    `; Filament: ${material} | Layer: 0.20mm | Perimeters: 4`,
    `G90 ; Absolute coordinates`,
    `M82 ; Extruder absolute mode`,
    `M140 S${bedTemp} ; Heat build plate`,
    `M104 S${nozzleTemp} ; Heat hotend`,
    `G28 ; Home all axes`,
    `M190 S${bedTemp} ; Wait for bed`,
    `M109 S${nozzleTemp} ; Wait for hotend`,
    `G92 E0 ; Reset extruder`,
    `G1 Z0.28 F3000 ; Initial layer height`,
    `G1 X${(-len).toFixed(1)} Y${(-wid).toFixed(1)} F4800 ; Skirt start`,
    `G1 X${len.toFixed(1)} Y${(-wid).toFixed(1)} E12.4 F1800`,
    `G1 X${len.toFixed(1)} Y${wid.toFixed(1)} E22.8`,
    `G1 X${(-len).toFixed(1)} Y${wid.toFixed(1)} E35.2`,
    `G1 X${(-len).toFixed(1)} Y${(-wid).toFixed(1)} E45.6`,
    `; ... ${Math.max(12, Math.round((design.overall_dimensions_mm.height ?? 40) / 0.2))} layers estimated`,
    `M104 S0 ; Turn off hotend`,
    `M140 S0 ; Turn off bed`,
    `G28 X0 ; Present part`,
    `M84 ; Disable motors`,
  ].join('\n');
}

export class FabricatorEngine {
  brand: string;
  history: FabricationResult[];

  constructor(brand = 'Cloud Dynasty') {
    this.brand = brand;
    this.history = [];
  }

  fabricate(idea: string, name?: string | null): FabricationResult {
    const trimmed = idea.trim();
    if (!trimmed) {
      throw new Error('Idea cannot be empty');
    }

    const design = this._generateDesign(trimmed, name ?? undefined);
    const simulation = this._simulate(design);
    const plan = this._createManufacturingPlan(design);
    const result: FabricationResult = {
      result_id: shortId(),
      idea: trimmed,
      design,
      simulation,
      plan,
      status: 'ready_for_fabrication',
      brand: `${this.brand} — Infinity Fabricator`,
      engine_source: 'parametric-core',
      generated_at: new Date().toISOString().replace(/Z$/, ''),
    };
    this.history.unshift(result);
    return result;
  }

  private _inferMaterial(text: string): MaterialType {
    const textL = text.toLowerCase();
    const explicitMatRegex: Array<[MaterialType, RegExp]> = [
      [MaterialType.TITANIUM, /\btitanium\b/],
      [MaterialType.CARBON_FIBER, /\bcarbon(?:\s+fiber)?\b/],
      [MaterialType.ALUMINUM, /\balumin(?:um|ium)\b/],
      [MaterialType.STEEL, /\bsteel\b/],
      [MaterialType.PETG, /\bpetg\b/],
      [MaterialType.NYLON, /\bnylon\b/],
      [MaterialType.ABS, /\babs\b/],
      [MaterialType.RESIN, /\bresin\b/],
      [MaterialType.WOOD, /\bwood(?:en)?\b/],
      [MaterialType.PLA, /\bpla\b/],
    ];
    for (const [mat, regex] of explicitMatRegex) {
      if (regex.test(textL)) {
        return mat;
      }
    }

    let bestMaterial: MaterialType = MaterialType.PLA;
    let bestScore = 0;

    for (const [mat, keywords] of MATERIAL_KEYWORDS) {
      let score = 0;
      for (const kw of keywords) {
        if (textL.includes(kw)) {
          score += 1;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestMaterial = mat;
      }
    }

    return bestScore === 0 ? MaterialType.PLA : bestMaterial;
  }

  private _inferComplexity(text: string, nComponents: number): ComplexityLevel {
    const textL = text.toLowerCase();
    const advancedKw = ['robot', 'drone', 'aerospace', 'medical', 'precision', 'multi-axis'];
    const complexKw = ['assembly', 'gear', 'mechanism', 'joint', 'moving'];

    if (advancedKw.some((k) => textL.includes(k)) || nComponents > 6) {
      return ComplexityLevel.ADVANCED;
    }
    if (complexKw.some((k) => textL.includes(k)) || nComponents > 3) {
      return ComplexityLevel.COMPLEX;
    }
    if (nComponents > 1) {
      return ComplexityLevel.MODERATE;
    }
    return ComplexityLevel.SIMPLE;
  }

  private _extractDimensions(text: string): Record<string, number> {
    let dims: Record<string, number> = { length: 100.0, width: 80.0, height: 40.0 };
    const patterns: Array<[RegExp, number]> = [
      [/(\d+(?:\.\d+)?)\s*mm/g, 1.0],
      [/(\d+(?:\.\d+)?)\s*cm/g, 10.0],
      [/(\d+(?:\.\d+)?)\s*in(?:ch)?/g, 25.4],
    ];
    const textL = text.toLowerCase();
    const found: number[] = [];

    for (const [pat, mult] of patterns) {
      for (const m of textL.matchAll(pat)) {
        found.push(parseFloat(m[1]) * mult);
      }
    }

    if (found.length >= 3) {
      dims = { length: found[0], width: found[1], height: found[2] };
    } else if (found.length === 2) {
      dims = { length: found[0], width: found[1], height: found[1] * 0.4 };
    } else if (found.length === 1) {
      dims = { length: found[0], width: found[0] * 0.8, height: found[0] * 0.4 };
    }

    return dims;
  }

  private _generateComponents(
    idea: string,
    material: MaterialType,
    dims: Record<string, number>,
  ): ComponentSpec[] {
    const textL = idea.toLowerCase();
    const components: ComponentSpec[] = [];
    const process = PROCESS_MAP[material] ?? ManufacturingProcess.FDM_3D_PRINT;

    const isPendant = ['pendant', 'jewelry', 'medallion', 'ring', 'charm'].some((k) =>
      textL.includes(k),
    );
    const isStand = ['stand', 'cradle', 'phone'].some((k) => textL.includes(k));
    const isEnclosure = ['enclosure', 'box', 'case', 'housing'].some((k) => textL.includes(k));
    const isBracket = ['bracket', 'clamp', 'holder', 'clip'].some((k) => textL.includes(k));
    const isGearbox = ['gear', 'wheel', 'pulley'].some((k) => textL.includes(k));

    // Primary Body with semantic CAD shape
    let primaryShape: (typeof CadShapeType)[keyof typeof CadShapeType] = CadShapeType.ENCLOSURE_SHELL;
    let primaryOffset: [number, number, number] = [0, 0, 0];
    let primaryWall = 3.2;

    if (isPendant) {
      primaryShape = CadShapeType.PENDANT_MEDALLION;
      primaryOffset = [0, 12, 0];
    } else if (isStand && !isEnclosure) {
      primaryShape = CadShapeType.STAND_CRADLE;
      primaryOffset = [0, 12, 0];
    } else if (isBracket && !isEnclosure) {
      primaryShape = CadShapeType.L_BRACKET;
      primaryOffset = [0, 0, 0];
    } else if (isGearbox) {
      primaryShape = CadShapeType.FRAME_HOUSING;
      primaryOffset = [0, 0, 0];
      primaryWall = 4.0;
    }

    components.push({
      name: isPendant
        ? 'Sculpted Medallion Body'
        : isStand && !isEnclosure
          ? 'Adjustable Cradle Spine'
          : isBracket && !isEnclosure
            ? 'Structural L-Bracket Frame'
            : 'Primary Body',
      description: `Main structural body derived from: ${idea.slice(0, 80)}`,
      dimensions_mm: { ...dims },
      material,
      process,
      quantity: 1,
      printable: true,
      assembly_order: 1,
      cad: {
        shape: primaryShape,
        offset_mm: primaryOffset,
        rotation_deg: [0, 0, 0],
        explode_vector: [0, 0, 0],
        wall_thickness_mm: primaryWall,
        bevel_mm: 2.0,
        mount_holes: isBracket || isEnclosure ? 4 : 0,
      },
    });

    if (['lid', 'cover', 'cap', 'top'].some((k) => textL.includes(k))) {
      const lidDims = {
        length: round(dims.length * 0.98, 1),
        width: round(dims.width * 0.98, 1),
        height: round(Math.max(4.0, dims.height * 0.16), 1),
      };
      components.push({
        name: 'Lid / Cover',
        description: 'Gasket-sealed matching lid plate with corner fasteners',
        dimensions_mm: lidDims,
        material,
        process,
        quantity: 1,
        printable: true,
        assembly_order: 2,
        cad: {
          shape: CadShapeType.LID_COVER,
          offset_mm: [0, dims.height * 0.54, 0],
          rotation_deg: [0, 0, 0],
          explode_vector: [0, dims.height * 0.95, 0],
          bevel_mm: 1.5,
          mount_holes: 4,
        },
      });
    }

    if (['stand', 'base', 'foot', 'feet', 'mount'].some((k) => textL.includes(k))) {
      const baseDims = {
        length: round(dims.length * 1.12, 1),
        width: round(dims.width * 1.12, 1),
        height: round(Math.max(6.0, dims.height * 0.2), 1),
      };
      components.push({
        name: 'Base / Stand',
        description: 'Weighted support base with countersunk anchor ears',
        dimensions_mm: baseDims,
        material,
        process,
        quantity: 1,
        printable: true,
        assembly_order: 0,
        cad: {
          shape: CadShapeType.BASE_PLATE,
          offset_mm: [0, -dims.height * 0.52, 0],
          rotation_deg: [0, 0, 0],
          explode_vector: [0, -dims.height * 0.85, 0],
          bevel_mm: 2.0,
          mount_holes: 4,
        },
      });
    }

    if (isGearbox) {
      const gearDia = round(Math.min(...Object.values(dims)) * 0.56, 1);
      components.push({
        name: 'Drive Gear Pair',
        description: 'Meshing involute spur gear set with shaft bore',
        dimensions_mm: { diameter: gearDia, height: 10.0 },
        material: material === MaterialType.PLA ? MaterialType.NYLON : material,
        process: ManufacturingProcess.FDM_3D_PRINT,
        quantity: 2,
        printable: true,
        assembly_order: 3,
        cad: {
          shape: CadShapeType.SPUR_GEAR,
          offset_mm: [0, dims.height * 0.14, 0],
          rotation_deg: [0, 0, 0],
          explode_vector: [0, dims.height * 0.72, dims.width * 0.45],
          teeth_count: 16,
          mount_holes: 1,
        },
      });
    }

    if (isBracket) {
      components.push({
        name: 'Reinforced Gusset Clamp',
        description: 'Dual mounting clamp & fastener collars',
        dimensions_mm: {
          length: round(dims.length * 0.34, 1),
          width: 24.0,
          height: 16.0,
        },
        material,
        process,
        quantity: 2,
        printable: true,
        assembly_order: 4,
        cad: {
          shape: CadShapeType.CYLINDER_HUB,
          offset_mm: [0, dims.height * 0.25, dims.width * 0.22],
          rotation_deg: [0, 0, 0],
          explode_vector: [dims.length * 0.55, dims.height * 0.3, dims.width * 0.5],
          mount_holes: 2,
        },
      });
    }

    if (isEnclosure) {
      components.push({
        name: 'Internal Tray',
        description: 'Removable PCB standoff tray and cable routing plate',
        dimensions_mm: {
          length: round(dims.length * 0.84, 1),
          width: round(dims.width * 0.84, 1),
          height: 4.5,
        },
        material,
        process,
        quantity: 1,
        printable: true,
        assembly_order: 2,
        cad: {
          shape: CadShapeType.PCB_TRAY,
          offset_mm: [0, -dims.height * 0.12, 0],
          rotation_deg: [0, 0, 0],
          explode_vector: [0, dims.height * 0.45, 0],
          mount_holes: 4,
        },
      });
    }

    return components;
  }

  private _estimateVolumeCm3(dims: Record<string, number>): number {
    if ('diameter' in dims) {
      const r = dims.diameter / 2 / 10;
      const h = (dims.height ?? 10) / 10;
      return Math.PI * r * r * h;
    }
    const vals = Object.values(dims);
    const padded = [...vals, 10, 10, 10].slice(0, 3);
    const [l, w, h] = padded.map((v) => v / 10);
    return Math.max(0.1, l * w * h * 0.35);
  }

  private _generateDesign(idea: string, name?: string): DesignSpec {
    const material = this._inferMaterial(idea);
    const dims = this._extractDimensions(idea);
    const components = this._generateComponents(idea, material, dims);
    const complexity = this._inferComplexity(idea, components.length);

    const totalVol = components.reduce(
      (sum, c) => sum + this._estimateVolumeCm3(c.dimensions_mm) * c.quantity,
      0,
    );
    const density = DENSITY_G_CM3[material] ?? 1.2;
    const totalGrams = totalVol * density;
    const cost = totalGrams * (COST_PER_GRAM[material] ?? 0.03);

    const isFdm =
      material === MaterialType.PLA ||
      material === MaterialType.ABS ||
      material === MaterialType.PETG ||
      material === MaterialType.NYLON;
    const printHours = isFdm ? totalVol / 12.0 : totalVol / 6.0;

    const title = name?.trim() ? name.trim() : this._titleFromIdea(idea);

    const notes = [
      `Primary material inferred: ${material}`,
      `Complexity assessed as: ${complexity}`,
      'Parametric CAD assembly generated with beveled extrusions and mounting bosses.',
      'Generative prototype design — obtain qualified engineering sign-off before load-bearing production.',
    ];

    return {
      design_id: shortId(),
      title,
      natural_language_idea: idea,
      summary: `Generative design for: ${idea.slice(0, 120)}`,
      complexity,
      components,
      overall_dimensions_mm: dims,
      estimated_print_time_hours: round(printHours, 2),
      estimated_total_cost_usd: round(cost, 2),
      design_notes: notes,
      created_at: new Date().toISOString().replace(/Z$/, ''),
    };
  }

  private _titleFromIdea(idea: string): string {
    const words = idea.match(/[A-Za-z0-9]+/g);
    if (!words || words.length === 0) {
      return 'Untitled Fabrication';
    }
    const title = words
      .slice(0, 6)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
    return title.slice(0, 60);
  }

  private _simulate(design: DesignSpec): SimulationResult {
    let score = 0.85;
    let thermal = 'low';
    const hotspots: string[] = [];
    const recs: string[] = [];

    const primaryMat = design.components[0]?.material ?? MaterialType.PLA;
    const maxTemp = MATERIAL_THERMAL_LIMIT_C[primaryMat] ?? 70;

    if (
      design.complexity === ComplexityLevel.COMPLEX ||
      design.complexity === ComplexityLevel.ADVANCED
    ) {
      score -= 0.1;
      recs.push('Perform detailed finite-element analysis (FEA) before load-bearing deployment.');
    }
    if (design.components.some((c) => c.material === MaterialType.PLA)) {
      thermal = 'moderate';
      recs.push('PLA softens above ~60°C — avoid sunlit enclosures or motor-adjacent mounts.');
    }
    if (design.components.length > 3) {
      hotspots.push('Mating fastener bosses and corner joints concentrate shear stress.');
      score -= 0.05;
    }
    if (design.components.some((c) => c.cad?.shape === CadShapeType.SPUR_GEAR)) {
      hotspots.push('Gear tooth root fillets carry cyclic bending fatigue under torque.');
      recs.push('Increase perimeter count to 5 walls and apply PTFE dry-film lubricant on teeth.');
    }

    score = Math.max(0.4, Math.min(0.98, score));
    const safetyFactor = round(1.2 + score * 1.4, 2);
    const estLoadN =
      primaryMat === MaterialType.ALUMINUM ||
      primaryMat === MaterialType.STEEL ||
      primaryMat === MaterialType.TITANIUM
        ? round(420 * score, 0)
        : round(65 * score, 0);

    return {
      structural_integrity_score: round(score, 2),
      thermal_risk: thermal,
      stress_hotspots: hotspots,
      recommendations:
        recs.length > 0 ? recs : ['Design appears well suited for prototype fabrication.'],
      simulation_confidence: 0.72,
      safety_factor: safetyFactor,
      max_temp_c: maxTemp,
      estimated_load_n: estLoadN,
      load_path_summary: `Primary load transfers through ${design.components[0]?.name ?? 'Primary Body'} into base mounting interfaces with ~${safetyFactor}x static safety factor estimate.`,
    };
  }

  private _createManufacturingPlan(design: DesignSpec): ManufacturingPlan {
    const matTotals = new Map<MaterialType, number>();

    for (const c of design.components) {
      const vol = this._estimateVolumeCm3(c.dimensions_mm) * c.quantity;
      const grams = vol * (DENSITY_G_CM3[c.material] ?? 1.2);
      matTotals.set(c.material, (matTotals.get(c.material) ?? 0) + grams);
    }

    const materials: MaterialRequirement[] = [];
    for (const [mat, grams] of matTotals.entries()) {
      const cost = grams * (COST_PER_GRAM[mat] ?? 0.05);
      materials.push({
        material: mat,
        quantity_grams: round(grams, 1),
        estimated_cost_usd: round(cost, 2),
        supplier_hint: 'Local filament / stock supplier',
        notes: `Approx. for all ${mat} components`,
      });
    }

    const primaryMat = design.components[0]?.material ?? MaterialType.PLA;
    const sequence = [
      '1. Verify CAD geometry tolerances and export STL/OBJ artifacts',
      '2. Slice printable components (0.2 mm layer height, 4 perimeters recommended)',
      '3. Clean build plate or clamp raw stock into fixture',
      '4. Execute additive or subtractive fabrication per component',
      '5. Post-process (support removal, deburring, sanding, or annealing)',
      '6. Assemble sub-components strictly following assembly_order',
      '7. Perform dimensional QA and non-destructive fit verification',
    ];

    const gcode_hints = [
      'Layer height: 0.20 mm (0.12 mm for fine gears/jewelry)',
      'Infill: 25–40% gyroid for isotropic strength',
      'Walls: 4 perimeters minimum around fastener bores',
      'Supports: Tree supports enabled for overhangs > 50°',
      `Bed temp: ${primaryMat === MaterialType.PLA ? '60°C' : primaryMat === MaterialType.PETG ? '75°C' : 'Material-specific'}`,
    ];

    const robotic_instructions = [
      'Home 6-axis workcell and verify tool-center-point (TCP) calibration',
      'Pick components sequentially by ascending assembly_order using soft-jaw gripper',
      'Verify part orientation and seating flushness with overhead vision check',
      'Apply torque-limited fastening driver (0.4 N·m polymer / 2.2 N·m aluminum)',
      'Log finished assembly mass and transfer to outbound QA tray',
    ];

    const safety = [
      'Wear eye protection and process-appropriate PPE',
      'Maintain active HEPA/carbon filtration for FDM/SLA enclosures',
      'Confirm machine endstops and bed leveling before long jobs',
      'Monitor high-temperature runs continuously with thermal runaway protection',
    ];

    const quality = [
      'Verify critical mating dimensions with digital calipers (±0.3 mm FDM / ±0.05 mm CNC)',
      'Inspect layer adhesion, warping, and surface finish uniformity',
      'Confirm smooth actuation/fit across all moving interfaces',
      'Conduct static load testing only after qualified engineering review',
    ];

    const totalCost = materials.reduce((sum, m) => sum + m.estimated_cost_usd, 0) + 5.0;
    const totalTime = design.estimated_print_time_hours + design.components.length * 0.5;

    return {
      plan_id: shortId(),
      design_id: design.design_id,
      materials,
      process_sequence: sequence,
      gcode_hints,
      robotic_instructions,
      estimated_total_time_hours: round(totalTime, 1),
      estimated_total_cost_usd: round(totalCost, 2),
      safety_notes: safety,
      quality_checks: quality,
      gcode_preview: buildGcodePreview(design, primaryMat),
    };
  }
}
