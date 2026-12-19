export const VERSION = '0.1.0';
export const BRAND = 'Cloud Dynasty';
export const TAGLINE = 'Beyond Boundaries. Beyond Time.';

export const MaterialType = {
  PLA: 'PLA',
  ABS: 'ABS',
  PETG: 'PETG',
  NYLON: 'Nylon',
  RESIN: 'Resin',
  ALUMINUM: 'Aluminum',
  STEEL: 'Steel',
  CARBON_FIBER: 'Carbon Fiber',
  WOOD: 'Wood',
  TITANIUM: 'Titanium',
  CUSTOM: 'Custom',
} as const;

export type MaterialType = (typeof MaterialType)[keyof typeof MaterialType];

export const ManufacturingProcess = {
  FDM_3D_PRINT: 'FDM 3D Printing',
  SLA_3D_PRINT: 'SLA 3D Printing',
  CNC_MILLING: 'CNC Milling',
  LASER_CUT: 'Laser Cutting',
  ROBOTIC_ASSEMBLY: 'Robotic Assembly',
  CASTING: 'Casting',
  INJECTION_MOLD: 'Injection Molding',
  MANUAL: 'Manual Assembly',
} as const;

export type ManufacturingProcess =
  (typeof ManufacturingProcess)[keyof typeof ManufacturingProcess];

export const ComplexityLevel = {
  SIMPLE: 'simple',
  MODERATE: 'moderate',
  COMPLEX: 'complex',
  ADVANCED: 'advanced',
} as const;

export type ComplexityLevel =
  (typeof ComplexityLevel)[keyof typeof ComplexityLevel];

export interface MaterialRequirement {
  material: MaterialType;
  quantity_grams: number;
  estimated_cost_usd: number;
  supplier_hint: string;
  notes: string;
}

export interface ComponentSpec {
  name: string;
  description: string;
  dimensions_mm: Record<string, number>;
  material: MaterialType;
  process: ManufacturingProcess;
  quantity: number;
  printable: boolean;
  assembly_order: number;
}

export interface DesignSpec {
  design_id: string;
  title: string;
  natural_language_idea: string;
  summary: string;
  complexity: ComplexityLevel;
  components: ComponentSpec[];
  overall_dimensions_mm: Record<string, number>;
  estimated_print_time_hours: number;
  estimated_total_cost_usd: number;
  design_notes: string[];
  created_at: string;
}

export interface SimulationResult {
  structural_integrity_score: number;
  thermal_risk: string;
  stress_hotspots: string[];
  recommendations: string[];
  simulation_confidence: number;
}

export interface ManufacturingPlan {
  plan_id: string;
  design_id: string;
  materials: MaterialRequirement[];
  process_sequence: string[];
  gcode_hints: string[];
  robotic_instructions: string[];
  estimated_total_time_hours: number;
  estimated_total_cost_usd: number;
  safety_notes: string[];
  quality_checks: string[];
}

export interface FabricationResult {
  result_id: string;
  idea: string;
  design: DesignSpec;
  simulation: SimulationResult;
  plan: ManufacturingPlan;
  status: string;
  brand: string;
  generated_at: string;
}

export function summarizeResult(result: FabricationResult): string {
  return [
    `[${result.brand}]`,
    `Idea: ${result.idea}`,
    `Design: ${result.design.title} (ID: ${result.design.design_id})`,
    `Components: ${result.design.components.length}`,
    `Complexity: ${result.design.complexity}`,
    `Est. Cost: $${result.plan.estimated_total_cost_usd.toFixed(2)}`,
    `Est. Time: ${result.plan.estimated_total_time_hours.toFixed(1)}h`,
    `Status: ${result.status}`,
  ].join('\n');
}
