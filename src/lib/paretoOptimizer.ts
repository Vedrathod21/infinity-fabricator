import { MaterialType } from './models.ts';
import type { FabricationResult } from './models.ts';
import { getMaterialProfile } from './materialDatabase.ts';
import { runAnalyticalEvaluation } from './engineeringPhysics.ts';
import { computeMassProperties } from './massProperties.ts';

export interface ParetoCandidate {
  id: string;
  material: MaterialType;
  wall_mm: number;
  mass_g: number;
  unit_cost_usd: number;
  safety_factor: number;
  is_pareto_optimal: boolean;
}

export interface ParetoAnalysis {
  method: string;
  candidates: ParetoCandidate[];
  frontier: ParetoCandidate[];
  note: string;
}

const CANDIDATE_MATERIALS: MaterialType[] = [
  MaterialType.PLA,
  MaterialType.PETG,
  MaterialType.ABS,
  MaterialType.NYLON,
  MaterialType.CARBON_FIBER,
  MaterialType.ALUMINUM,
];

const CANDIDATE_WALLS_MM = [2.0, 3.0, 4.2, 5.5];

/**
 * Discrete multi-objective Pareto front sweep over (material x wall thickness).
 * Objectives: minimize mass_g, minimize unit_cost_usd, maximize safety_factor.
 * Explicitly documents discrete grid search rather than global optimality.
 */
export function computeParetoFront(
  base: FabricationResult,
  appliedLoadN?: number,
): ParetoAnalysis {
  const candidates: ParetoCandidate[] = [];

  for (const mat of CANDIDATE_MATERIALS) {
    const profile = getMaterialProfile(mat);
    const processOverhead = profile.category === 'metal' ? 28 : profile.id === 'Carbon Fiber' ? 12 : 4;

    for (const wall of CANDIDATE_WALLS_MM) {
      const cloned: FabricationResult = {
        ...base,
        design: {
          ...base.design,
          components: base.design.components.map((c) => ({
            ...c,
            material: mat,
            cad: c.cad ? { ...c.cad, wall_thickness_mm: wall } : undefined,
          })),
        },
      };

      const mass = computeMassProperties(cloned).total_mass_g;
      const physics = runAnalyticalEvaluation(cloned, { appliedLoadN });
      const rawMatCost = (mass / 1000) * profile.cost_per_kg_usd;
      const unitCost = rawMatCost + processOverhead + base.design.components.length * 1.6;

      candidates.push({
        id: `${mat}_${wall}`,
        material: mat,
        wall_mm: wall,
        mass_g: Number(mass.toFixed(1)),
        unit_cost_usd: Number(unitCost.toFixed(2)),
        safety_factor: physics.factor_of_safety,
        is_pareto_optimal: false,
      });
    }
  }

  // Non-dominated sorting: a dominates b if a is <= mass, <= cost, >= FoS, and strictly better in at least one
  for (let i = 0; i < candidates.length; i++) {
    const b = candidates[i];
    let dominated = false;
    for (let j = 0; j < candidates.length; j++) {
      if (i === j) continue;
      const a = candidates[j];
      const noWorse =
        a.mass_g <= b.mass_g &&
        a.unit_cost_usd <= b.unit_cost_usd &&
        a.safety_factor >= b.safety_factor;
      const strictlyBetter =
        a.mass_g < b.mass_g ||
        a.unit_cost_usd < b.unit_cost_usd ||
        a.safety_factor > b.safety_factor;
      if (noWorse && strictlyBetter) {
        dominated = true;
        break;
      }
    }
    b.is_pareto_optimal = !dominated;
  }

  const frontier = candidates
    .filter((c) => c.is_pareto_optimal)
    .sort((a, b) => a.unit_cost_usd - b.unit_cost_usd);

  return {
    method: `Discrete Grid Search (${CANDIDATE_MATERIALS.length} materials × ${CANDIDATE_WALLS_MM.length} wall gauges = ${candidates.length} candidates)`,
    candidates,
    frontier,
    note: 'Identifies non-dominated trade-offs across the evaluated discrete grid only; does not claim continuous global optimality.',
  };
}
