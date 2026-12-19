export const VERSION = '0.2.0';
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

export const CadShapeType = {
  ENCLOSURE_SHELL: 'enclosure_shell',
  LID_COVER: 'lid_cover',
  BASE_PLATE: 'base_plate',
  SPUR_GEAR: 'spur_gear',
  L_BRACKET: 'l_bracket',
  PCB_TRAY: 'pcb_tray',
  STAND_CRADLE: 'stand_cradle',
  PENDANT_MEDALLION: 'pendant_medallion',
  CYLINDER_HUB: 'cylinder_hub',
  FRAME_HOUSING: 'frame_housing',
} as const;

export type CadShapeType = (typeof CadShapeType)[keyof typeof CadShapeType];

export interface ComponentCadGeometry {
  shape: CadShapeType;
  offset_mm: [number, number, number];
  rotation_deg: [number, number, number];
  explode_vector: [number, number, number];
  wall_thickness_mm?: number;
  bevel_mm?: number;
  teeth_count?: number;
  mount_holes?: number;
}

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
  cad?: ComponentCadGeometry;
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
  safety_factor?: number;
  max_temp_c?: number;
  estimated_load_n?: number;
  load_path_summary?: string;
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
  gcode_preview?: string;
}

export interface FabricationResult {
  result_id: string;
  idea: string;
  design: DesignSpec;
  simulation: SimulationResult;
  plan: ManufacturingPlan;
  status: string;
  brand: string;
  engine_source?: 'gemini-ai' | 'parametric-core';
  generated_at: string;
}

export const MATERIAL_THERMAL_LIMIT_C: Record<MaterialType, number> = {
  [MaterialType.PLA]: 60,
  [MaterialType.ABS]: 98,
  [MaterialType.PETG]: 80,
  [MaterialType.NYLON]: 115,
  [MaterialType.RESIN]: 70,
  [MaterialType.ALUMINUM]: 350,
  [MaterialType.STEEL]: 500,
  [MaterialType.CARBON_FIBER]: 180,
  [MaterialType.WOOD]: 140,
  [MaterialType.TITANIUM]: 600,
  [MaterialType.CUSTOM]: 90,
};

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
