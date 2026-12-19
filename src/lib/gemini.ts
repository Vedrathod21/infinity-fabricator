import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import {
  BRAND,
  CadShapeType,
  ComplexityLevel,
  MATERIAL_THERMAL_LIMIT_C,
  ManufacturingProcess,
  MaterialType,
} from './models.ts';
import type {
  ComponentSpec,
  FabricationResult,
} from './models.ts';
import { buildGcodePreview } from './core.ts';

function shortId(): string {
  return crypto.randomUUID().slice(0, 8);
}

const VALID_MATERIALS = new Set<string>(Object.values(MaterialType));
const VALID_PROCESSES = new Set<string>(Object.values(ManufacturingProcess));
const VALID_COMPLEXITY = new Set<string>(Object.values(ComplexityLevel));
const VALID_SHAPES = new Set<string>(Object.values(CadShapeType));

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Concise engineering title (3-6 words).' },
    summary: { type: 'string', description: '1-2 sentence technical design summary.' },
    complexity: {
      type: 'string',
      enum: Object.values(ComplexityLevel),
    },
    overall_dimensions_mm: {
      type: 'object',
      properties: {
        length: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
      },
      required: ['length', 'width', 'height'],
    },
    estimated_print_time_hours: { type: 'number' },
    estimated_total_cost_usd: { type: 'number' },
    design_notes: { type: 'array', items: { type: 'string' } },
    components: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          material: { type: 'string', enum: Object.values(MaterialType) },
          process: { type: 'string', enum: Object.values(ManufacturingProcess) },
          length_mm: { type: 'number' },
          width_mm: { type: 'number' },
          height_mm: { type: 'number' },
          diameter_mm: { type: 'number' },
          quantity: { type: 'integer' },
          printable: { type: 'boolean' },
          assembly_order: { type: 'integer' },
          shape: { type: 'string', enum: Object.values(CadShapeType) },
          offset_x_mm: { type: 'number' },
          offset_y_mm: { type: 'number' },
          offset_z_mm: { type: 'number' },
          explode_x_mm: { type: 'number' },
          explode_y_mm: { type: 'number' },
          explode_z_mm: { type: 'number' },
          wall_thickness_mm: { type: 'number' },
          teeth_count: { type: 'integer' },
          mount_holes: { type: 'integer' },
        },
        required: [
          'name',
          'description',
          'material',
          'process',
          'length_mm',
          'width_mm',
          'height_mm',
          'quantity',
          'printable',
          'assembly_order',
          'shape',
          'offset_x_mm',
          'offset_y_mm',
          'offset_z_mm',
          'explode_x_mm',
          'explode_y_mm',
          'explode_z_mm',
        ],
      },
    },
    simulation: {
      type: 'object',
      properties: {
        structural_integrity_score: { type: 'number' },
        thermal_risk: { type: 'string', enum: ['low', 'moderate', 'high'] },
        stress_hotspots: { type: 'array', items: { type: 'string' } },
        recommendations: { type: 'array', items: { type: 'string' } },
        simulation_confidence: { type: 'number' },
        safety_factor: { type: 'number' },
        max_temp_c: { type: 'number' },
        estimated_load_n: { type: 'number' },
        load_path_summary: { type: 'string' },
      },
      required: [
        'structural_integrity_score',
        'thermal_risk',
        'stress_hotspots',
        'recommendations',
        'simulation_confidence',
        'safety_factor',
        'max_temp_c',
        'estimated_load_n',
        'load_path_summary',
      ],
    },
    materials: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          material: { type: 'string', enum: Object.values(MaterialType) },
          quantity_grams: { type: 'number' },
          estimated_cost_usd: { type: 'number' },
          supplier_hint: { type: 'string' },
          notes: { type: 'string' },
        },
        required: ['material', 'quantity_grams', 'estimated_cost_usd', 'supplier_hint', 'notes'],
      },
    },
    process_sequence: { type: 'array', items: { type: 'string' } },
    gcode_hints: { type: 'array', items: { type: 'string' } },
    robotic_instructions: { type: 'array', items: { type: 'string' } },
    safety_notes: { type: 'array', items: { type: 'string' } },
    quality_checks: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'title',
    'summary',
    'complexity',
    'overall_dimensions_mm',
    'estimated_print_time_hours',
    'estimated_total_cost_usd',
    'design_notes',
    'components',
    'simulation',
    'materials',
    'process_sequence',
    'gcode_hints',
    'robotic_instructions',
    'safety_notes',
    'quality_checks',
  ],
};

interface RawAiPayload {
  title: string;
  summary: string;
  complexity: string;
  overall_dimensions_mm: { length: number; width: number; height: number };
  estimated_print_time_hours: number;
  estimated_total_cost_usd: number;
  design_notes: string[];
  components: Array<{
    name: string;
    description: string;
    material: string;
    process: string;
    length_mm: number;
    width_mm: number;
    height_mm: number;
    diameter_mm?: number;
    quantity: number;
    printable: boolean;
    assembly_order: number;
    shape: string;
    offset_x_mm: number;
    offset_y_mm: number;
    offset_z_mm: number;
    explode_x_mm: number;
    explode_y_mm: number;
    explode_z_mm: number;
    wall_thickness_mm?: number;
    teeth_count?: number;
    mount_holes?: number;
  }>;
  simulation: {
    structural_integrity_score: number;
    thermal_risk: string;
    stress_hotspots: string[];
    recommendations: string[];
    simulation_confidence: number;
    safety_factor: number;
    max_temp_c: number;
    estimated_load_n: number;
    load_path_summary: string;
  };
  materials: Array<{
    material: string;
    quantity_grams: number;
    estimated_cost_usd: number;
    supplier_hint: string;
    notes: string;
  }>;
  process_sequence: string[];
  gcode_hints: string[];
  robotic_instructions: string[];
  safety_notes: string[];
  quality_checks: string[];
}

export async function fabricateWithGemini(
  idea: string,
  name?: string,
): Promise<FabricationResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets, or switch the engine selector to Parametric Core.',
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const prompt = name?.trim()
    ? `Design title requested: "${name.trim()}".\nIdea: ${idea}`
    : `Idea: ${idea}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You are an autonomous mechanical and manufacturing engineer for Infinity Fabricator (Cloud Dynasty). ' +
      'Convert the natural-language product idea into a realistic, physically grounded multi-component engineering specification, ' +
      '3D parametric CAD assembly layout (in millimeters, Y-up, properly positioned so components do not awkwardly float or collapse into a single point), ' +
      'structural/thermal simulation estimates, bill of materials, manufacturing sequence, slicer hints, robotic workcell instructions, safety notes, and quality checks. ' +
      'Always produce 2 to 6 well-proportioned components with realistic explode vectors so an exploded CAD view reveals the full assembly clearly.',
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: RESPONSE_SCHEMA,
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('AI model returned an empty engineering specification.');
  }

  const parsed = JSON.parse(text) as RawAiPayload;
  const designId = shortId();
  const now = new Date().toISOString().replace(/Z$/, '');

  const components: ComponentSpec[] = parsed.components.map((c) => {
    const mat = VALID_MATERIALS.has(c.material)
      ? (c.material as MaterialType)
      : MaterialType.PLA;
    const proc = VALID_PROCESSES.has(c.process)
      ? (c.process as ManufacturingProcess)
      : ManufacturingProcess.FDM_3D_PRINT;
    const shape = VALID_SHAPES.has(c.shape)
      ? (c.shape as (typeof CadShapeType)[keyof typeof CadShapeType])
      : CadShapeType.ENCLOSURE_SHELL;

    const dims: Record<string, number> =
      shape === CadShapeType.SPUR_GEAR || shape === CadShapeType.PENDANT_MEDALLION
        ? {
            diameter: Math.max(8, c.diameter_mm ?? c.length_mm ?? 40),
            height: Math.max(2, c.height_mm ?? 8),
          }
        : {
            length: Math.max(5, c.length_mm ?? 80),
            width: Math.max(5, c.width_mm ?? 60),
            height: Math.max(2, c.height_mm ?? 20),
          };

    return {
      name: c.name,
      description: c.description,
      dimensions_mm: dims,
      material: mat,
      process: proc,
      quantity: Math.max(1, c.quantity || 1),
      printable: Boolean(c.printable),
      assembly_order: c.assembly_order ?? 1,
      cad: {
        shape,
        offset_mm: [c.offset_x_mm || 0, c.offset_y_mm || 0, c.offset_z_mm || 0],
        rotation_deg: [0, 0, 0],
        explode_vector: [c.explode_x_mm || 0, c.explode_y_mm || 0, c.explode_z_mm || 0],
        wall_thickness_mm: c.wall_thickness_mm,
        teeth_count: c.teeth_count,
        mount_holes: c.mount_holes,
      },
    };
  });

  const primaryMat = components[0]?.material ?? MaterialType.PLA;
  const design = {
    design_id: designId,
    title: name?.trim() ? name.trim() : parsed.title,
    natural_language_idea: idea,
    summary: parsed.summary,
    complexity: VALID_COMPLEXITY.has(parsed.complexity)
      ? (parsed.complexity as ComplexityLevel)
      : ComplexityLevel.MODERATE,
    components,
    overall_dimensions_mm: parsed.overall_dimensions_mm,
    estimated_print_time_hours: Number((parsed.estimated_print_time_hours || 2).toFixed(2)),
    estimated_total_cost_usd: Number((parsed.estimated_total_cost_usd || 10).toFixed(2)),
    design_notes: parsed.design_notes,
    created_at: now,
  };

  return {
    result_id: shortId(),
    idea,
    design,
    simulation: {
      structural_integrity_score: Math.max(
        0.1,
        Math.min(0.99, Number((parsed.simulation.structural_integrity_score || 0.8).toFixed(2))),
      ),
      thermal_risk: parsed.simulation.thermal_risk || 'low',
      stress_hotspots: parsed.simulation.stress_hotspots || [],
      recommendations: parsed.simulation.recommendations || [],
      simulation_confidence: Math.max(
        0.1,
        Math.min(0.99, Number((parsed.simulation.simulation_confidence || 0.78).toFixed(2))),
      ),
      safety_factor: Number((parsed.simulation.safety_factor || 1.8).toFixed(2)),
      max_temp_c: parsed.simulation.max_temp_c ?? MATERIAL_THERMAL_LIMIT_C[primaryMat] ?? 70,
      estimated_load_n: Math.round(parsed.simulation.estimated_load_n || 80),
      load_path_summary: parsed.simulation.load_path_summary,
    },
    plan: {
      plan_id: shortId(),
      design_id: designId,
      materials: parsed.materials.map((m) => ({
        material: VALID_MATERIALS.has(m.material) ? (m.material as MaterialType) : primaryMat,
        quantity_grams: Number((m.quantity_grams || 25).toFixed(1)),
        estimated_cost_usd: Number((m.estimated_cost_usd || 2).toFixed(2)),
        supplier_hint: m.supplier_hint || 'Industrial supplier',
        notes: m.notes || '',
      })),
      process_sequence: parsed.process_sequence,
      gcode_hints: parsed.gcode_hints,
      robotic_instructions: parsed.robotic_instructions,
      estimated_total_time_hours: Number(
        ((parsed.estimated_print_time_hours || 2) + components.length * 0.4).toFixed(1),
      ),
      estimated_total_cost_usd: Number((parsed.estimated_total_cost_usd || 10).toFixed(2)),
      safety_notes: parsed.safety_notes,
      quality_checks: parsed.quality_checks,
      gcode_preview: buildGcodePreview(design, primaryMat),
    },
    status: 'ready_for_fabrication',
    brand: `${BRAND} — Infinity Fabricator`,
    engine_source: 'gemini-ai',
    generated_at: now,
  };
}
