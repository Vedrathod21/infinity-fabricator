import { CadShapeType } from './models.ts';
import type { FabricationResult } from './models.ts';
import { getMaterialProfile, specificStrength } from './materialDatabase.ts';
import type { MaterialProfile } from './materialDatabase.ts';

export type CalculationBasis = 'analytical' | 'heuristic' | 'ai-estimate';

export interface AnalyticalMetrics {
  basis: CalculationBasis;
  primary_material: string;
  formula_label: string;
  max_bending_stress_mpa: number;
  allowable_stress_mpa: number;
  estimated_deflection_mm: number;
  factor_of_safety: number;
  natural_frequency_hz: number;
  thermal_margin_c: number;
  specific_strength: number;
  assumed_load_n: number;
  ambient_temp_c: number;
  geometric_conflicts: string[];
  dfm_findings: string[];
  dfa_score: number;
  provenance_note: string;
}

export function runAnalyticalEvaluation(
  result: FabricationResult,
  options?: {
    appliedLoadN?: number;
    ambientTempC?: number;
    customMaterials?: MaterialProfile[];
  },
): AnalyticalMetrics {
  const dims = result.design.overall_dimensions_mm;
  const L = Math.max(10, dims.length ?? 100);
  const W = Math.max(8, dims.width ?? 80);
  const H = Math.max(2, dims.height ?? 40);

  const primaryComp = result.design.components[0];
  const matName = primaryComp?.material ?? 'PLA';
  const mat = getMaterialProfile(matName, options?.customMaterials);

  const isMetal = mat.category === 'metal';
  const assumedLoadN = options?.appliedLoadN ?? (isMetal ? 120 : 25);
  const ambientTempC = options?.ambientTempC ?? 25;

  const isGear = result.design.components.some((c) => c.cad?.shape === CadShapeType.SPUR_GEAR);
  const wallMm = Math.max(1.2, primaryComp?.cad?.wall_thickness_mm ?? 3.2);

  let maxStressMpa = 0;
  let deflectionMm = 0;
  let formulaLabel = 'Euler-Bernoulli Cantilever Bending (σ = 6FL / bh², δ = FL³ / 3EI)';

  if (isGear) {
    // Lewis bending equation approximation: σ = Wt / (b * m * Y), Y ≈ 0.30 for 16T
    const pitchDiaMm = Math.max(15, result.design.components.find((c) => c.cad?.shape === CadShapeType.SPUR_GEAR)?.dimensions_mm.diameter ?? 36);
    const faceWidth = Math.max(4, result.design.components.find((c) => c.cad?.shape === CadShapeType.SPUR_GEAR)?.dimensions_mm.height ?? 10);
    const moduleMm = pitchDiaMm / 16;
    const Y = 0.296;
    maxStressMpa = assumedLoadN / Math.max(1, faceWidth * moduleMm * Y);
    const E = mat.elastic_modulus_gpa * 1000;
    deflectionMm = (assumedLoadN * Math.pow(moduleMm * 2.2, 3)) / (3 * E * ((faceWidth * Math.pow(moduleMm * 1.4, 3)) / 12));
    formulaLabel = 'Lewis Gear Tooth Bending Approximation (σ = Wt / bmY)';
  } else {
    // Hollow / solid rectangular section approximation
    const b = W;
    const hEff = Math.min(H, Math.max(wallMm * 2.4, H * 0.45));
    const I = (b * Math.pow(hEff, 3)) / 12; // mm^4
    const c = hEff / 2;
    const M = assumedLoadN * (L * 0.65); // N·mm
    maxStressMpa = (M * c) / Math.max(1, I); // MPa
    const E = mat.elastic_modulus_gpa * 1000; // N/mm^2
    deflectionMm = (assumedLoadN * Math.pow(L * 0.65, 3)) / (3 * E * Math.max(1, I));
  }

  // Printed polymer anisotropy derating (Z-axis layer bonds)
  const anisotropyFactor =
    mat.category === 'polymer' || mat.category === 'engineering_plastic' || mat.category === 'resin'
      ? 0.62
      : 1.0;
  const allowableStressMpa = mat.yield_strength_mpa * anisotropyFactor;
  const fos = Math.min(25, allowableStressMpa / Math.max(0.05, maxStressMpa));
  const thermalMarginC = mat.max_operating_temp_c - ambientTempC;

  // First-order cantilever fundamental natural frequency:
  // f1 = (1.875^2 / (2 * pi * L^2)) * sqrt((E * I) / (rho * A))
  const Lm = Math.max(0.015, L / 1000);
  const Wm = Math.max(0.008, W / 1000);
  const hEffM = Math.max(0.002, Math.min(H, Math.max(wallMm * 2.4, H * 0.45)) / 1000);
  const Im4 = (Wm * Math.pow(hEffM, 3)) / 12;
  const Am2 = Wm * hEffM;
  const EPa = mat.elastic_modulus_gpa * 1e9;
  const rhoKgM3 = mat.density_g_cm3 * 1000;
  const naturalFreqHz = Math.max(
    1,
    Math.min(50000, ((1.875 * 1.875) / (2 * Math.PI * Lm * Lm)) * Math.sqrt((EPa * Im4) / Math.max(1e-6, rhoKgM3 * Am2))),
  );

  // Lightweight bounding-box overlap detection (assembly conflict check)
  const conflicts: string[] = [];
  const comps = result.design.components;
  for (let i = 0; i < comps.length; i++) {
    for (let j = i + 1; j < comps.length; j++) {
      const a = comps[i];
      const b = comps[j];
      const aOff = a.cad?.offset_mm ?? [0, 0, 0];
      const bOff = b.cad?.offset_mm ?? [0, 0, 0];
      const aH = (a.dimensions_mm.height ?? 10) / 2;
      const bH = (b.dimensions_mm.height ?? 10) / 2;
      const dy = Math.abs(aOff[1] - bOff[1]);
      if (dy < 0.5 && Math.abs(aOff[0] - bOff[0]) < 1 && Math.abs(aOff[2] - bOff[2]) < 1) {
        conflicts.push(`${a.name} and ${b.name} share nearly identical origin coordinates — verify nesting clearance.`);
      } else if (a.cad?.shape === CadShapeType.LID_COVER && b.cad?.shape === CadShapeType.ENCLOSURE_SHELL && dy < aH + bH - 8) {
        conflicts.push(`Lid seating overlap detected between ${a.name} and ${b.name}; verify gasket step depth.`);
      }
    }
  }

  // DFM findings
  const dfmFindings: string[] = [];
  if (wallMm < 1.6) {
    dfmFindings.push(`Thin wall (${wallMm.toFixed(1)} mm): increase to ≥ 2.0 mm for reliable 0.4 mm nozzle perimeters.`);
  }
  if (H / Math.min(L, W) > 2.2) {
    dfmFindings.push('High aspect ratio may require a brim or sacrificial raft to avoid bed detachment.');
  }
  if (mat.id === 'PLA' && thermalMarginC < 25) {
    dfmFindings.push('Narrow thermal margin for PLA; consider PETG, ABS, or Nylon if exposed to sunlight.');
  }
  if (dfmFindings.length === 0) {
    dfmFindings.push('Wall thicknesses and envelope proportions fall within standard prototype DFM ranges.');
  }

  // DFA score based on component count & assembly order uniqueness
  const uniqueOrders = new Set(comps.map((c) => c.assembly_order)).size;
  const dfaScore = Math.max(
    45,
    Math.min(98, Math.round(96 - Math.max(0, comps.length - 2) * 5 + (uniqueOrders === comps.length ? 2 : -4))),
  );

  return {
    basis: 'analytical',
    primary_material: mat.name,
    formula_label: formulaLabel,
    max_bending_stress_mpa: Number(maxStressMpa.toFixed(2)),
    allowable_stress_mpa: Number(allowableStressMpa.toFixed(1)),
    estimated_deflection_mm: Number(Math.min(99, deflectionMm).toFixed(3)),
    factor_of_safety: Number(fos.toFixed(2)),
    natural_frequency_hz: Math.round(naturalFreqHz),
    thermal_margin_c: Math.round(thermalMarginC),
    specific_strength: specificStrength(mat),
    assumed_load_n: assumedLoadN,
    ambient_temp_c: ambientTempC,
    geometric_conflicts: conflicts,
    dfm_findings: dfmFindings,
    dfa_score: dfaScore,
    provenance_note:
      'Analytical approximation using reference ASTM/ASM bulk properties with FDM anisotropy derating (0.62×). Not a certified FEA solver result.',
  };
}

export interface CostBreakdown {
  material_cost_usd: number;
  machine_time_usd: number;
  post_processing_usd: number;
  overhead_usd: number;
  unit_total_usd: number;
  batch_tiers: Array<{ qty: number; unit_usd: number; total_usd: number; discount_pct: number }>;
  energy_kwh_est: number;
}

export function calculateCostBreakdown(
  result: FabricationResult,
  machineHourlyRateUsd = 4.5,
): CostBreakdown {
  const materialCost = result.plan.materials.reduce((s, m) => s + m.estimated_cost_usd, 0);
  const machineTime = result.design.estimated_print_time_hours * machineHourlyRateUsd;
  const postProcess = result.design.components.length * 1.75;
  const overhead = Math.max(2.5, (materialCost + machineTime) * 0.12);
  const unitTotal = materialCost + machineTime + postProcess + overhead;

  const tiers = [
    { qty: 1, discount: 0 },
    { qty: 10, discount: 12 },
    { qty: 50, discount: 24 },
    { qty: 100, discount: 32 },
  ].map(({ qty, discount }) => {
    const unit = unitTotal * (1 - discount / 100);
    return {
      qty,
      discount_pct: discount,
      unit_usd: Number(unit.toFixed(2)),
      total_usd: Number((unit * qty).toFixed(2)),
    };
  });

  // Typical desktop printer/CNC average draw proxy (0.18 kW)
  const energyKwh = Number((result.plan.estimated_total_time_hours * 0.18).toFixed(2));

  return {
    material_cost_usd: Number(materialCost.toFixed(2)),
    machine_time_usd: Number(machineTime.toFixed(2)),
    post_processing_usd: Number(postProcess.toFixed(2)),
    overhead_usd: Number(overhead.toFixed(2)),
    unit_total_usd: Number(unitTotal.toFixed(2)),
    batch_tiers: tiers,
    energy_kwh_est: energyKwh,
  };
}
