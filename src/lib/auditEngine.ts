import { computeMassProperties } from './massProperties.ts';
import { runAnalyticalEvaluation } from './engineeringPhysics.ts';
import { DEFAULT_MACHINE_PROFILES, checkMachineFit } from './machines.ts';
import { validateGcode } from './gcodeValidator.ts';
import { runScenarioMatrix } from './scenarioEngine.ts';
import type { MaterialProfile } from './materialDatabase.ts';
import type { FabricationResult } from './models.ts';

export type AuditLevel = 'technical' | 'professional' | 'master';
export type AuditCheckStatus = 'passed' | 'warning' | 'failed' | 'unverified';

export interface AuditFinding {
  id: string;
  level: AuditLevel;
  title: string;
  status: AuditCheckStatus;
  evidence: string;
  recommendation?: string;
}

export interface ThreeLevelAuditReport {
  design_id: string;
  executed_at: string;
  prototype_readiness_pct: number;
  certified_for_production: false;
  summary: {
    passed: number;
    warning: number;
    failed: number;
    unverified: number;
  };
  findings: AuditFinding[];
  disclaimer: string;
}

/**
 * Performs an independent 3-level deterministic audit (Technical, Professional, Master)
 * over a FabricationResult. Never reports unexecuted FEA or physical tests as passed.
 */
export function runThreeLevelAudit(
  result: FabricationResult,
  machineId = 'fdm_desktop_250',
  customMaterials: MaterialProfile[] = [],
): ThreeLevelAuditReport {
  const machine =
    DEFAULT_MACHINE_PROFILES.find((m) => m.id === machineId) ?? DEFAULT_MACHINE_PROFILES[0];
  const mp = computeMassProperties(result, customMaterials);
  const evalRes = runAnalyticalEvaluation(result, { customMaterials });
  const fit = checkMachineFit(result.design.components, machine);
  const gc = validateGcode(result.plan.gcode_preview ?? '', machine);
  const matrix = runScenarioMatrix(result, { customMaterials });

  const findings: AuditFinding[] = [
    // Level A — Technical Audit
    {
      id: 'tech_geometry',
      level: 'technical',
      title: 'Parametric assembly mass & inertia valid',
      status: mp.total_mass_g > 0 && mp.total_volume_cm3 > 0 ? 'passed' : 'failed',
      evidence: `Volume ${mp.total_volume_cm3} cm³, mass ${mp.total_mass_g} g across ${result.design.components.length} component(s).`,
      recommendation: mp.total_mass_g > 0 ? undefined : 'Ensure positive part dimensions before export.',
    },
    {
      id: 'tech_interference',
      level: 'technical',
      title: 'Origin-overlap & lid seating interference check',
      status: evalRes.geometric_conflicts.length === 0 ? 'passed' : 'warning',
      evidence:
        evalRes.geometric_conflicts.length === 0
          ? 'No origin-overlap or lid-seating interference detected.'
          : `${evalRes.geometric_conflicts.length} conflict(s): ${evalRes.geometric_conflicts[0]}`,
      recommendation:
        evalRes.geometric_conflicts.length === 0 ? undefined : 'Adjust component offset_mm values in CAD Studio.',
    },
    {
      id: 'tech_gcode',
      level: 'technical',
      title: 'Starter G-code preview safety envelope',
      status: gc.safe_to_preview ? 'passed' : 'failed',
      evidence: gc.safe_to_preview
        ? `Preview passes bounds & header checks (${gc.line_count} lines).`
        : gc.errors.join(' | '),
      recommendation: gc.safe_to_preview ? undefined : 'Resolve flagged travel or temperature errors before previewing.',
    },
    {
      id: 'tech_machine_fit',
      level: 'technical',
      title: `Build-envelope fit (${machine.name})`,
      status: fit.fits_all_parts ? (fit.wall_warnings.length === 0 ? 'passed' : 'warning') : 'warning',
      evidence: fit.fits_all_parts
        ? `All parts fit ${machine.build_volume_mm.x}×${machine.build_volume_mm.y}×${machine.build_volume_mm.z} mm (${fit.wall_warnings.length} wall warning(s)).`
        : `${fit.oversized_parts.length} oversized part(s) exceed target envelope.`,
      recommendation: fit.fits_all_parts ? undefined : 'Split oversized parts or select a larger machine profile.',
    },

    // Level B — Professional Audit
    {
      id: 'pro_safety_factor',
      level: 'professional',
      title: 'Nominal analytical static safety factor',
      status: evalRes.factor_of_safety >= 1.5 ? 'passed' : evalRes.factor_of_safety >= 1.0 ? 'warning' : 'failed',
      evidence: `Analytical FoS ${evalRes.factor_of_safety.toFixed(2)}× (${evalRes.formula_label}).`,
      recommendation:
        evalRes.factor_of_safety >= 1.5 ? undefined : 'Increase wall thickness or upgrade to higher-yield stock.',
    },
    {
      id: 'pro_thermal',
      level: 'professional',
      title: 'Thermal operating margin (25°C ambient baseline)',
      status: evalRes.thermal_margin_c >= 25 ? 'passed' : evalRes.thermal_margin_c >= 10 ? 'warning' : 'failed',
      evidence: `Margin ${evalRes.thermal_margin_c}°C below material operating limit.`,
      recommendation: evalRes.thermal_margin_c >= 25 ? undefined : 'Evaluate higher-HDT polymer or metallic alloy.',
    },
    {
      id: 'pro_scenarios',
      level: 'professional',
      title: '5-scenario load/temperature sensitivity sweep',
      status: matrix.scenarios.some((s) => s.status === 'critical') ? 'warning' : 'passed',
      evidence: `Worst-case (${matrix.scenarios[4].applied_load_n} N / ${matrix.scenarios[4].ambient_temp_c}°C): ${matrix.scenarios[4].status.toUpperCase()} (FoS ${matrix.scenarios[4].factor_of_safety.toFixed(2)}×).`,
      recommendation: matrix.scenarios.some((s) => s.status === 'critical')
        ? matrix.scenarios.find((s) => s.status === 'critical')?.mitigation
        : undefined,
    },
    {
      id: 'pro_certified_fea',
      level: 'professional',
      title: 'Independent certified FEA / CFD solver validation',
      status: 'unverified',
      evidence: 'External solver (CalculiX / Elmer FEM / OpenFOAM) is not installed in this Node.js runtime.',
      recommendation: 'Export CadQuery (.py) / STEP and run external FEA before load-bearing use.',
    },

    // Level C — Master Audit
    {
      id: 'master_deliverables',
      level: 'master',
      title: 'Multi-format CAD, BOM & documentation readiness',
      status: result.plan.materials.length > 0 && result.plan.process_sequence.length > 0 ? 'passed' : 'warning',
      evidence: `${result.plan.materials.length} material line(s), ${result.plan.process_sequence.length} process step(s), ${result.plan.quality_checks.length} QA gate(s).`,
    },
    {
      id: 'master_human_signoff',
      level: 'master',
      title: 'Qualified human review & physical coupon test',
      status: 'unverified',
      evidence: 'Autonomous software cannot replace licensed engineering sign-off or physical validation.',
      recommendation: 'Complete dimensional inspection and load coupon testing prior to field deployment.',
    },
  ];

  const summary = {
    passed: findings.filter((f) => f.status === 'passed').length,
    warning: findings.filter((f) => f.status === 'warning').length,
    failed: findings.filter((f) => f.status === 'failed').length,
    unverified: findings.filter((f) => f.status === 'unverified').length,
  };

  // Readiness applies strictly to deterministic prototype review checks (excluding external unverified gates)
  const verifiableCount = Math.max(1, findings.length - summary.unverified);
  const score = (summary.passed + summary.warning * 0.5) / verifiableCount;

  return {
    design_id: result.design.design_id,
    executed_at: new Date().toISOString(),
    prototype_readiness_pct: Math.round(score * 100),
    certified_for_production: false,
    summary,
    findings,
    disclaimer:
      'Readiness percentage measures automated prototype-review checks only. It does NOT constitute safety certification, regulatory compliance, or certified FEA validation.',
  };
}
