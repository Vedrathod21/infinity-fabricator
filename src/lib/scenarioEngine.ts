import { runAnalyticalEvaluation } from './engineeringPhysics.ts';
import type { MaterialProfile } from './materialDatabase.ts';
import type { FabricationResult } from './models.ts';

export type ScenarioStatus = 'nominal' | 'caution' | 'critical';

export interface OperatingScenario {
  id: 'optimistic' | 'normal' | 'stress' | 'overload' | 'worst_case';
  label: string;
  load_multiplier: number;
  applied_load_n: number;
  ambient_temp_c: number;
  factor_of_safety: number;
  max_bending_stress_mpa: number;
  estimated_deflection_mm: number;
  thermal_margin_c: number;
  status: ScenarioStatus;
  mitigation: string;
}

export interface ScenarioMatrixReport {
  basis: 'analytical_approximation';
  nominal_load_n: number;
  nominal_temp_c: number;
  provenance_note: string;
  scenarios: OperatingScenario[];
}

const SCENARIO_DEFS: Array<{
  id: OperatingScenario['id'];
  label: string;
  load_multiplier: number;
  temp_delta_c: number;
}> = [
  { id: 'optimistic', label: 'Optimistic', load_multiplier: 0.6, temp_delta_c: -5 },
  { id: 'normal', label: 'Normal Operating', load_multiplier: 1.0, temp_delta_c: 0 },
  { id: 'stress', label: 'Stress / Peak Duty', load_multiplier: 1.75, temp_delta_c: 15 },
  { id: 'overload', label: 'Failure / Overload', load_multiplier: 2.5, temp_delta_c: 30 },
  { id: 'worst_case', label: 'Worst-Case Combined', load_multiplier: 3.25, temp_delta_c: 45 },
];

/**
 * Evaluates 5 deterministic operating scenarios using the analytical mechanics
 * engine. Never fabricates FEA results; clearly documents analytical basis.
 */
export function runScenarioMatrix(
  result: FabricationResult,
  options: { nominalLoadN?: number; nominalTempC?: number; customMaterials?: MaterialProfile[] } = {},
): ScenarioMatrixReport {
  const nominalLoadN = Math.max(1, options.nominalLoadN ?? 25);
  const nominalTempC = options.nominalTempC ?? 25;

  const scenarios: OperatingScenario[] = SCENARIO_DEFS.map((def) => {
    const appliedLoadN = Number((nominalLoadN * def.load_multiplier).toFixed(1));
    const ambientTempC = Math.round(nominalTempC + def.temp_delta_c);
    const evalRes = runAnalyticalEvaluation(result, {
      appliedLoadN,
      ambientTempC,
      customMaterials: options.customMaterials,
    });

    const isCritical = evalRes.factor_of_safety < 1.0 || evalRes.thermal_margin_c < 5;
    const isCaution = !isCritical && (evalRes.factor_of_safety < 1.5 || evalRes.thermal_margin_c < 20);
    const status: ScenarioStatus = isCritical ? 'critical' : isCaution ? 'caution' : 'nominal';

    let mitigation = 'Continue standard prototype dimensional and visual inspection.';
    if (evalRes.thermal_margin_c < 5 && evalRes.factor_of_safety < 1.0) {
      mitigation = 'Upgrade to higher-temp metallic/composite stock and thicken load-bearing walls before testing.';
    } else if (evalRes.thermal_margin_c < 15) {
      mitigation = 'Add ventilation/heatsink relief or switch to higher-HDT material (e.g., Nylon, PA-CF, Aluminum).';
    } else if (evalRes.factor_of_safety < 1.0) {
      mitigation = 'Exceeds analytical yield margin — increase wall thickness, add gussets, or raise material grade.';
    } else if (evalRes.factor_of_safety < 1.5) {
      mitigation = 'Marginal static safety factor — verify with physical load coupon or external FEA solver.';
    }

    return {
      id: def.id,
      label: def.label,
      load_multiplier: def.load_multiplier,
      applied_load_n: appliedLoadN,
      ambient_temp_c: ambientTempC,
      factor_of_safety: evalRes.factor_of_safety,
      max_bending_stress_mpa: evalRes.max_bending_stress_mpa,
      estimated_deflection_mm: evalRes.estimated_deflection_mm,
      thermal_margin_c: evalRes.thermal_margin_c,
      status,
      mitigation,
    };
  });

  return {
    basis: 'analytical_approximation',
    nominal_load_n: nominalLoadN,
    nominal_temp_c: nominalTempC,
    provenance_note:
      'Analytical stress/deflection/thermal sweeps across 5 load-temperature envelopes. Not certified FEA or regulatory compliance evidence.',
    scenarios,
  };
}
