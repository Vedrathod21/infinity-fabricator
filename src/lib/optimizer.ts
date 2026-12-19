import { MaterialType } from './models.ts';
import type { FabricationResult } from './models.ts';
import { getMaterialProfile } from './materialDatabase.ts';

export interface OptimizationAlternative {
  id: 'lightweight' | 'low_cost' | 'high_strength';
  label: string;
  what_changed: string;
  why: string;
  benefits: string;
  tradeoffs: string;
  validation_required: string;
  estimated_mass_delta_pct: number;
  estimated_cost_delta_pct: number;
  estimated_strength_delta_pct: number;
  recommended_material: MaterialType;
  wall_scale: number;
  dim_scale: number;
}

export function generateOptimizationAlternatives(
  result: FabricationResult,
): OptimizationAlternative[] {
  const currentMat = result.design.components[0]?.material ?? MaterialType.PLA;
  const currentProfile = getMaterialProfile(currentMat);

  return [
    {
      id: 'lightweight',
      label: 'Lightweight Variant',
      what_changed: `Wall thickness scaled by 0.80× and shell switched to ${
        currentProfile.category === 'metal' ? 'Aluminum 6061-T6' : 'Carbon Fiber Composite (PA-CF)'
      }.`,
      why: 'Reduces moving inertia and raw mass while keeping bending stiffness through composite or light-alloy substitution.',
      benefits: 'Lower assembly mass and faster machine cycle time.',
      tradeoffs: 'Higher material unit cost and reduced tolerance for accidental impact on thin ribs.',
      validation_required: 'Confirm local wall buckling and fastener pull-out strength before deployment.',
      estimated_mass_delta_pct: currentProfile.category === 'metal' ? -32 : -22,
      estimated_cost_delta_pct: currentProfile.category === 'metal' ? -10 : 28,
      estimated_strength_delta_pct: currentProfile.category === 'metal' ? 8 : 35,
      recommended_material:
        currentProfile.category === 'metal' ? MaterialType.ALUMINUM : MaterialType.CARBON_FIBER,
      wall_scale: 0.8,
      dim_scale: 0.96,
    },
    {
      id: 'low_cost',
      label: 'Cost-Optimized Variant',
      what_changed: `Primary stock substituted to ${
        currentProfile.category === 'metal' ? 'Aluminum' : 'PETG / PLA'
      } with simplified geometry envelopes (-6% bounding size).`,
      why: 'Minimizes material spend and shortens print/machining hours for batch prototyping.',
      benefits: 'Significant per-unit cost reduction and wider local supplier availability.',
      tradeoffs: 'Lower maximum operating temperature and reduced peak yield margin.',
      validation_required: 'Run thermal soak test and verify mating tolerance across prototype batch.',
      estimated_mass_delta_pct: -12,
      estimated_cost_delta_pct: currentMat === MaterialType.TITANIUM ? -72 : -26,
      estimated_strength_delta_pct: -15,
      recommended_material:
        currentProfile.category === 'metal' ? MaterialType.ALUMINUM : MaterialType.PETG,
      wall_scale: 0.92,
      dim_scale: 0.94,
    },
    {
      id: 'high_strength',
      label: 'High-Strength Variant',
      what_changed: `Wall thickness reinforced by 1.35× and upgraded to ${
        currentProfile.category === 'metal' ? 'Stainless Steel / Titanium' : 'Nylon / Carbon Fiber'
      }.`,
      why: 'Maximizes static factor of safety, cyclic fatigue life, and elevated-temperature stability.',
      benefits: 'Higher load capacity and improved thermal/chemical durability.',
      tradeoffs: 'Increased mass, longer cycle time, and higher raw material expense.',
      validation_required: 'Perform certified FEA and proof-load test on a sacrificial physical unit.',
      estimated_mass_delta_pct: currentProfile.category === 'metal' ? 24 : 18,
      estimated_cost_delta_pct: currentProfile.category === 'metal' ? 42 : 34,
      estimated_strength_delta_pct: 68,
      recommended_material:
        currentProfile.category === 'metal' ? MaterialType.STEEL : MaterialType.NYLON,
      wall_scale: 1.35,
      dim_scale: 1.0,
    },
  ];
}

export function applyOptimizationVariant(
  result: FabricationResult,
  variant: OptimizationAlternative,
): FabricationResult {
  const newId = `${result.design.design_id.slice(0, 5)}${variant.id[0]}1`;
  const now = new Date().toISOString().replace(/Z$/, '');
  const massFactor = 1 + variant.estimated_mass_delta_pct / 100;
  const costFactor = 1 + variant.estimated_cost_delta_pct / 100;
  const strengthFactor = 1 + variant.estimated_strength_delta_pct / 100;

  return {
    ...result,
    result_id: newId,
    generated_at: now,
    design: {
      ...result.design,
      design_id: newId,
      title: `${result.design.title} (${variant.label.replace(' Variant', '')})`,
      created_at: now,
      estimated_total_cost_usd: Number((result.design.estimated_total_cost_usd * costFactor).toFixed(2)),
      estimated_print_time_hours: Number(
        (result.design.estimated_print_time_hours * Math.max(0.65, variant.dim_scale)).toFixed(2),
      ),
      overall_dimensions_mm: Object.fromEntries(
        Object.entries(result.design.overall_dimensions_mm).map(([k, v]) => [
          k,
          Number((v * variant.dim_scale).toFixed(1)),
        ]),
      ),
      components: result.design.components.map((c) => ({
        ...c,
        material: variant.recommended_material,
        dimensions_mm: Object.fromEntries(
          Object.entries(c.dimensions_mm).map(([k, v]) => [
            k,
            Number((v * variant.dim_scale).toFixed(1)),
          ]),
        ),
        cad: c.cad
          ? {
              ...c.cad,
              wall_thickness_mm: c.cad.wall_thickness_mm
                ? Number((c.cad.wall_thickness_mm * variant.wall_scale).toFixed(1))
                : undefined,
            }
          : undefined,
      })),
      design_notes: [
        ...result.design.design_notes,
        `Optimization applied (${variant.label}): ${variant.what_changed}`,
      ],
    },
    simulation: {
      ...result.simulation,
      structural_integrity_score: Number(
        Math.min(0.98, Math.max(0.45, result.simulation.structural_integrity_score * Math.sqrt(strengthFactor))).toFixed(2),
      ),
      safety_factor: Number(
        ((result.simulation.safety_factor ?? 1.8) * strengthFactor).toFixed(2),
      ),
    },
    plan: {
      ...result.plan,
      design_id: newId,
      materials: result.plan.materials.map((m) => ({
        ...m,
        material: variant.recommended_material,
        quantity_grams: Number((m.quantity_grams * massFactor).toFixed(1)),
        estimated_cost_usd: Number((m.estimated_cost_usd * costFactor).toFixed(2)),
      })),
      estimated_total_cost_usd: Number((result.plan.estimated_total_cost_usd * costFactor).toFixed(2)),
      estimated_total_time_hours: Number(
        (result.plan.estimated_total_time_hours * Math.max(0.65, variant.dim_scale)).toFixed(1),
      ),
    },
  };
}
