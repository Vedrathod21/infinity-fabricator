import crypto from 'node:crypto';
import {
  ComplexityLevel,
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
  [MaterialType.PETG, ['petg', 'food', 'transparent', 'chemical']],
  [MaterialType.NYLON, ['nylon', 'flexible', 'gear', 'strong']],
  [MaterialType.RESIN, ['resin', 'detail', 'jewelry', 'fine']],
  [MaterialType.ALUMINUM, ['aluminum', 'aluminium', 'metal', 'lightweight metal']],
  [MaterialType.STEEL, ['steel', 'heavy', 'structural', 'frame']],
  [MaterialType.CARBON_FIBER, ['carbon', 'fiber', 'lightweight strong', 'aerospace']],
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

function shortId(): string {
  return crypto.randomUUID().slice(0, 8);
}

function round(val: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((val + Number.EPSILON) * factor) / factor;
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
      generated_at: new Date().toISOString().replace(/Z$/, ''),
    };
    this.history.unshift(result);
    return result;
  }

  private _inferMaterial(text: string): MaterialType {
    const textL = text.toLowerCase();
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

    components.push({
      name: 'Primary Body',
      description: `Main structural body derived from: ${idea.slice(0, 80)}`,
      dimensions_mm: { ...dims },
      material,
      process,
      quantity: 1,
      printable: true,
      assembly_order: 1,
    });

    if (['lid', 'cover', 'cap', 'top'].some((k) => textL.includes(k))) {
      components.push({
        name: 'Lid / Cover',
        description: 'Matching lid or cover plate',
        dimensions_mm: {
          length: dims.length * 0.95,
          width: dims.width * 0.95,
          height: Math.max(2.0, dims.height * 0.15),
        },
        material,
        process,
        quantity: 1,
        printable: true,
        assembly_order: 2,
      });
    }

    if (['stand', 'base', 'foot', 'mount'].some((k) => textL.includes(k))) {
      components.push({
        name: 'Base / Stand',
        description: 'Support base or mounting plate',
        dimensions_mm: {
          length: dims.length * 1.1,
          width: dims.width * 1.1,
          height: Math.max(5.0, dims.height * 0.2),
        },
        material,
        process,
        quantity: 1,
        printable: true,
        assembly_order: 0,
      });
    }

    if (['gear', 'wheel', 'pulley'].some((k) => textL.includes(k))) {
      components.push({
        name: 'Drive Gear',
        description: 'Functional gear or wheel element',
        dimensions_mm: {
          diameter: Math.min(...Object.values(dims)) * 0.4,
          height: 8.0,
        },
        material: material === MaterialType.PLA ? MaterialType.NYLON : material,
        process: ManufacturingProcess.FDM_3D_PRINT,
        quantity: 2,
        printable: true,
        assembly_order: 3,
      });
    }

    if (['bracket', 'clamp', 'holder', 'clip'].some((k) => textL.includes(k))) {
      components.push({
        name: 'Bracket / Clamp',
        description: 'Mounting or clamping hardware',
        dimensions_mm: {
          length: dims.length * 0.3,
          width: 20.0,
          height: 15.0,
        },
        material,
        process,
        quantity: 2,
        printable: true,
        assembly_order: 4,
      });
    }

    if (['enclosure', 'box', 'case', 'housing'].some((k) => textL.includes(k))) {
      components.push({
        name: 'Internal Tray',
        description: 'Internal organizational tray or PCB mount',
        dimensions_mm: {
          length: dims.length * 0.85,
          width: dims.width * 0.85,
          height: 3.0,
        },
        material,
        process,
        quantity: 1,
        printable: true,
        assembly_order: 2,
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
    const totalGrams = totalVol * 1.2;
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
      'This is a generative prototype design — engineering validation required before physical production.',
      'Cloud Dynasty Infinity Fabricator does not replace professional engineering sign-off.',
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

    if (
      design.complexity === ComplexityLevel.COMPLEX ||
      design.complexity === ComplexityLevel.ADVANCED
    ) {
      score -= 0.1;
      recs.push('Perform detailed FEA before load-bearing use.');
    }
    if (design.components.some((c) => c.material === MaterialType.PLA)) {
      thermal = 'moderate';
      recs.push('PLA softens above ~60°C — avoid high-temperature environments.');
    }
    if (design.components.length > 4) {
      hotspots.push('Assembly interfaces may concentrate stress.');
      score -= 0.05;
    }

    score = Math.max(0.4, Math.min(0.98, score));
    return {
      structural_integrity_score: round(score, 2),
      thermal_risk: thermal,
      stress_hotspots: hotspots,
      recommendations: recs.length > 0 ? recs : ['Design appears suitable for prototype fabrication.'],
      simulation_confidence: 0.72,
    };
  }

  private _createManufacturingPlan(design: DesignSpec): ManufacturingPlan {
    const matTotals = new Map<MaterialType, number>();

    for (const c of design.components) {
      const vol = this._estimateVolumeCm3(c.dimensions_mm) * c.quantity;
      const grams = vol * 1.2;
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

    const process_sequence = [
      '1. Finalize CAD models from design specification',
      '2. Slice printable components (0.2 mm layer height recommended for prototypes)',
      '3. Prepare build plate / fixtures',
      '4. Execute additive or subtractive manufacturing per component',
      '5. Post-process (support removal, sanding, annealing if required)',
      '6. Assemble according to assembly_order',
      '7. Perform quality checks and functional test',
    ];

    const gcode_hints = [
      'Layer height: 0.2 mm',
      'Infill: 20–40% depending on strength needs',
      'Walls: 3–4 perimeters',
      'Supports: tree or normal as geometry requires',
      'Bed temperature: material-dependent (PLA ~60°C)',
    ];

    const robotic_instructions = [
      'If robotic arm available: pick-and-place components by assembly_order',
      'Use force-limited end-effector for delicate parts',
      'Vision verification of fit before permanent fastening',
    ];

    const safety_notes = [
      'Wear appropriate PPE for the chosen process',
      'Ensure adequate ventilation for FDM/SLA',
      'Verify machine calibration before long prints',
      'Never leave unattended high-temperature processes unattended without monitoring',
    ];

    const quality_checks = [
      'Dimensional check against design_mm tolerances (±0.3 mm typical for FDM)',
      'Visual inspection for layer adhesion and warping',
      'Functional fit test of mating parts',
      'Load test only after engineering review for structural parts',
    ];

    const totalCost = materials.reduce((sum, m) => sum + m.estimated_cost_usd, 0) + 5.0;
    const totalTime = design.estimated_print_time_hours + design.components.length * 0.5;

    return {
      plan_id: shortId(),
      design_id: design.design_id,
      materials,
      process_sequence,
      gcode_hints,
      robotic_instructions,
      estimated_total_time_hours: round(totalTime, 1),
      estimated_total_cost_usd: round(totalCost, 2),
      safety_notes,
      quality_checks,
    };
  }
}
