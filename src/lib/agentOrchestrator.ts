import { analyzeRequirements } from './requirements.ts';
import { getMaterialProfile } from './materialDatabase.ts';
import { computeMassProperties } from './massProperties.ts';
import { calculateCostBreakdown, runAnalyticalEvaluation } from './engineeringPhysics.ts';
import { computeParetoFront } from './paretoOptimizer.ts';
import { DEFAULT_MACHINE_PROFILES, checkMachineFit } from './machines.ts';
import { validateGcode } from './gcodeValidator.ts';
import type { MaterialProfile } from './materialDatabase.ts';
import type { FabricationResult } from './models.ts';

export type AgentStageStatus = 'passed' | 'warning' | 'blocked';

export interface AgentStageExecution {
  id: string;
  agent: string;
  mode: 'deterministic' | 'hybrid-ai' | 'human-gate';
  status: AgentStageStatus;
  duration_ms: number;
  summary: string;
  outputs: Record<string, string | number | boolean>;
}

export interface PipelineRunReport {
  design_id: string;
  executed_at: string;
  total_duration_ms: number;
  requires_human_approval: boolean;
  overall_status: AgentStageStatus;
  stages: AgentStageExecution[];
}

function runStage(
  id: string,
  agent: string,
  mode: AgentStageExecution['mode'],
  fn: () => Omit<AgentStageExecution, 'id' | 'agent' | 'mode' | 'duration_ms'>,
): AgentStageExecution {
  const start = performance.now();
  const outcome = fn();
  const elapsed = Number(Math.max(0.01, performance.now() - start).toFixed(2));
  return {
    id,
    agent,
    mode,
    duration_ms: elapsed,
    ...outcome,
  };
}

/**
 * Executes the 10-stage engineering orchestration pipeline over a
 * FabricationResult using deterministic modules and typed stage contracts.
 * Explicitly flags human-approval gates prior to physical fabrication.
 */
export function runEngineeringPipeline(
  result: FabricationResult,
  machineId = 'fdm_desktop_250',
  customMaterials: MaterialProfile[] = [],
): PipelineRunReport {
  const totalStart = performance.now();
  const machine =
    DEFAULT_MACHINE_PROFILES.find((m) => m.id === machineId) ?? DEFAULT_MACHINE_PROFILES[0];
  const primaryMat = getMaterialProfile(result.design.components[0]?.material ?? 'PLA', customMaterials);
  const analytical = runAnalyticalEvaluation(result, { customMaterials });

  const stages: AgentStageExecution[] = [
    runStage('requirements', 'Requirement Analysis Agent', 'deterministic', () => {
      const req = analyzeRequirements(result.idea);
      return {
        status: req.completeness_pct >= 50 ? 'passed' : 'warning',
        summary: `Spec completeness ${req.completeness_pct}% (${req.clarification_questions.length} open clarification item(s)).`,
        outputs: {
          completeness_pct: req.completeness_pct,
          has_dimensions: req.has_dimensions,
          has_material: req.has_material,
          open_questions: req.clarification_questions.length,
        },
      };
    }),
    runStage('design', 'Mechanical Design Agent', result.engine_source === 'gemini-ai' ? 'hybrid-ai' : 'deterministic', () => ({
      status: result.design.components.length > 0 ? 'passed' : 'blocked',
      summary: `${result.design.components.length} component(s) decomposed (${result.design.complexity} complexity).`,
      outputs: {
        components: result.design.components.length,
        complexity: result.design.complexity,
        engine: result.engine_source ?? 'parametric-core',
      },
    })),
    runStage('cad', 'CAD Generation Agent', 'deterministic', () => {
      const mp = computeMassProperties(result, customMaterials);
      return {
        status: mp.total_volume_cm3 > 0 ? 'passed' : 'blocked',
        summary: `Assembly volume ${mp.total_volume_cm3} cm³, mass ${mp.total_mass_g} g, area ${mp.total_surface_area_cm2} cm².`,
        outputs: {
          volume_cm3: mp.total_volume_cm3,
          mass_g: mp.total_mass_g,
          surface_area_cm2: mp.total_surface_area_cm2,
        },
      };
    }),
    runStage('materials', 'Material Selection Agent', 'deterministic', () => ({
      status: primaryMat.is_custom ? 'warning' : 'passed',
      summary: `${primaryMat.name} (yield ${primaryMat.yield_strength_mpa} MPa, max ${primaryMat.max_operating_temp_c}°C).`,
      outputs: {
        material: primaryMat.name,
        density_g_cm3: primaryMat.density_g_cm3,
        yield_mpa: primaryMat.yield_strength_mpa,
      },
    })),
    runStage('structural', 'Structural Analysis Agent', 'deterministic', () => {
      return {
        status: analytical.factor_of_safety >= 1.5 ? 'passed' : analytical.factor_of_safety >= 1.0 ? 'warning' : 'blocked',
        summary: `Analytical FoS ${analytical.factor_of_safety.toFixed(2)}×, peak stress ${analytical.max_bending_stress_mpa} MPa, 1st mode ${analytical.natural_frequency_hz} Hz.`,
        outputs: {
          safety_factor: analytical.factor_of_safety,
          peak_stress_mpa: analytical.max_bending_stress_mpa,
          natural_freq_hz: analytical.natural_frequency_hz,
        },
      };
    }),
    runStage('thermal', 'Thermal Analysis Agent', 'deterministic', () => {
      return {
        status: analytical.thermal_margin_c >= 25 ? 'passed' : analytical.thermal_margin_c >= 10 ? 'warning' : 'blocked',
        summary: `Thermal margin ${analytical.thermal_margin_c}°C above 25°C ambient baseline.`,
        outputs: {
          thermal_margin_c: analytical.thermal_margin_c,
          max_operating_temp_c: primaryMat.max_operating_temp_c,
        },
      };
    }),
    runStage('manufacturing', 'Manufacturing Agent', 'deterministic', () => {
      const fit = checkMachineFit(result.design.components, machine);
      return {
        status: fit.fits_all_parts && fit.wall_warnings.length === 0 ? 'passed' : 'warning',
        summary: fit.fits_all_parts
          ? `Fits ${machine.name} envelope (${fit.wall_warnings.length} wall warning(s)).`
          : `${fit.oversized_parts.length} part(s) exceed ${machine.name} envelope.`,
        outputs: {
          machine: machine.name,
          fits_envelope: fit.fits_all_parts,
          wall_warnings: fit.wall_warnings.length,
        },
      };
    }),
    runStage('cost_opt', 'Cost Optimization Agent', 'deterministic', () => {
      const cost = calculateCostBreakdown(result, machine.hourly_rate_usd);
      const pareto = computeParetoFront(result);
      return {
        status: 'passed',
        summary: `Unit est. $${cost.unit_total_usd.toFixed(2)} (${cost.energy_kwh_est} kWh) · ${pareto.frontier.length} Pareto candidates.`,
        outputs: {
          unit_cost_usd: cost.unit_total_usd,
          energy_kwh: cost.energy_kwh_est,
          pareto_frontier: pareto.frontier.length,
        },
      };
    }),
    runStage('validation', 'Design Validation Agent', 'deterministic', () => {
      const gc = validateGcode(result.plan.gcode_preview ?? '', machine);
      const hasIssues = analytical.geometric_conflicts.length > 0 || !gc.safe_to_preview;
      return {
        status: !gc.safe_to_preview ? 'blocked' : hasIssues ? 'warning' : 'passed',
        summary: `Conflicts: ${analytical.geometric_conflicts.length} · G-code safe preview: ${gc.safe_to_preview ? 'yes' : 'no'}.`,
        outputs: {
          geometric_conflicts: analytical.geometric_conflicts.length,
          gcode_safe_preview: gc.safe_to_preview,
          dfa_score: analytical.dfa_score,
        },
      };
    }),
    runStage('qa_gate', 'Quality Assurance & Approval Gate', 'human-gate', () => ({
      status: 'warning',
      summary: 'Awaiting qualified human engineering review before physical manufacturing.',
      outputs: {
        certified_fea: false,
        auto_machine_exec: false,
        human_review_required: true,
      },
    })),
  ];

  const hasBlocked = stages.some((s) => s.status === 'blocked');
  const hasWarn = stages.some((s) => s.status === 'warning');

  return {
    design_id: result.design.design_id,
    executed_at: new Date().toISOString(),
    total_duration_ms: Number(Math.max(0.05, performance.now() - totalStart).toFixed(2)),
    requires_human_approval: true,
    overall_status: hasBlocked ? 'blocked' : hasWarn ? 'warning' : 'passed',
    stages,
  };
}
