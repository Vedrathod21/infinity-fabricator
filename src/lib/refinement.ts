import { MATERIAL_THERMAL_LIMIT_C, MaterialType } from './models.ts';
import type { FabricationResult } from './models.ts';
import { runAnalyticalEvaluation } from './engineeringPhysics.ts';

export interface RefinementResult {
  result: FabricationResult;
  changes: string[];
}

const MATERIAL_PATTERNS: Array<[RegExp, MaterialType]> = [
  [/\bcarbon[\s-]?fiber\b|\bcf\b/i, MaterialType.CARBON_FIBER],
  [/\btitanium\b|\bti[\s-]?6al\b/i, MaterialType.TITANIUM],
  [/\baluminum\b|\baluminium\b|\b6061\b/i, MaterialType.ALUMINUM],
  [/\bstainless\b|\bsteel\b/i, MaterialType.STEEL],
  [/\bpetg\b/i, MaterialType.PETG],
  [/\bnylon\b|\bpa12\b/i, MaterialType.NYLON],
  [/\babs\b/i, MaterialType.ABS],
  [/\bresin\b|\bsla\b/i, MaterialType.RESIN],
  [/\bwood\b|\bplywood\b|\bbirch\b/i, MaterialType.WOOD],
  [/\bpla\b/i, MaterialType.PLA],
];

/**
 * Context-aware deterministic refinement engine.
 * Parses natural-language delta instructions (dimensions, scaling, wall
 * thickness, material swap) against an existing design and returns a new
 * versioned revision with documented change notes.
 */
export function refineDesign(base: FabricationResult, instruction: string): RefinementResult {
  const text = instruction.trim();
  if (!text) {
    throw new Error('Refinement instruction cannot be empty.');
  }

  const changes: string[] = [];
  const oldL = base.design.overall_dimensions_mm.length ?? 100;
  const oldW = base.design.overall_dimensions_mm.width ?? 80;
  const oldH = base.design.overall_dimensions_mm.height ?? 40;
  let newL = oldL;
  let newW = oldW;
  let newH = oldH;
  let newWall: number | undefined;
  let newMaterial: MaterialType | undefined;

  // Percentage scale e.g. "20% wider", "15% taller", "10% smaller"
  const pctMatch = text.match(/(\d+(?:\.\d+)?)\s*%\s*(wider|narrower|longer|shorter|taller|bigger|larger|smaller)/i);
  if (pctMatch) {
    const pct = Math.min(80, Math.max(1, Number(pctMatch[1]))) / 100;
    const dir = pctMatch[2].toLowerCase();
    const factor = ['narrower', 'shorter', 'smaller'].includes(dir) ? 1 - pct : 1 + pct;
    if (dir === 'wider' || dir === 'narrower') {
      newW = Number((oldW * factor).toFixed(1));
      changes.push(`Width adjusted to ${newW} mm (${Math.round(pct * 100)}% ${dir}).`);
    } else if (dir === 'longer' || dir === 'shorter') {
      newL = Number((oldL * factor).toFixed(1));
      changes.push(`Length adjusted to ${newL} mm (${Math.round(pct * 100)}% ${dir}).`);
    } else if (dir === 'taller') {
      newH = Number((oldH * factor).toFixed(1));
      changes.push(`Height adjusted to ${newH} mm (${Math.round(pct * 100)}% taller).`);
    } else {
      newL = Number((oldL * factor).toFixed(1));
      newW = Number((oldW * factor).toFixed(1));
      newH = Number((oldH * factor).toFixed(1));
      changes.push(`Uniformly scaled ${dir} by ${Math.round(pct * 100)}%.`);
    }
  }

  // Uniform multiplier e.g. "scale 1.25x"
  const scaleMatch = text.match(/scale\s*(?:by|to|up|down)?\s*(\d+(?:\.\d+)?)\s*x/i);
  if (scaleMatch) {
    const f = Math.min(3, Math.max(0.3, Number(scaleMatch[1])));
    newL = Number((oldL * f).toFixed(1));
    newW = Number((oldW * f).toFixed(1));
    newH = Number((oldH * f).toFixed(1));
    changes.push(`Uniformly scaled geometry by ${f}×.`);
  }

  // Explicit axis dimensions e.g. "length 180mm", "width to 120 mm", "height 60mm"
  const axisRegex = /\b(length|width|height)\s*(?:to|of|=|:)?\s*(\d+(?:\.\d+)?)\s*mm\b/gi;
  let m: RegExpExecArray | null;
  while ((m = axisRegex.exec(text)) !== null) {
    const axis = m[1].toLowerCase();
    const val = Math.min(600, Math.max(5, Number(m[2])));
    if (axis === 'length') {
      newL = val;
      changes.push(`Length set to ${val} mm.`);
    } else if (axis === 'width') {
      newW = val;
      changes.push(`Width set to ${val} mm.`);
    } else if (axis === 'height') {
      newH = val;
      changes.push(`Height set to ${val} mm.`);
    }
  }

  // Wall thickness e.g. "wall 4.5mm", "walls to 5 mm", "thicker walls"
  const wallMatch = text.match(/\bwalls?\s*(?:thickness)?\s*(?:to|of|=|:)?\s*(\d+(?:\.\d+)?)\s*mm\b/i);
  if (wallMatch) {
    newWall = Math.min(12, Math.max(1.2, Number(wallMatch[1])));
    changes.push(`Wall thickness set to ${newWall} mm.`);
  } else if (/\bthicker\s+walls?\b|\breinforce\b/i.test(text)) {
    const cur = base.design.components[0]?.cad?.wall_thickness_mm ?? 3.2;
    newWall = Number(Math.min(12, cur + 1.2).toFixed(1));
    changes.push(`Walls reinforced from ${cur} mm to ${newWall} mm.`);
  } else if (/\bthinner\s+walls?\b|\blightweight\b/i.test(text)) {
    const cur = base.design.components[0]?.cad?.wall_thickness_mm ?? 3.2;
    newWall = Number(Math.max(1.6, cur - 0.8).toFixed(1));
    changes.push(`Walls reduced from ${cur} mm to ${newWall} mm.`);
  }

  // Material substitution
  for (const [pattern, mat] of MATERIAL_PATTERNS) {
    if (pattern.test(text)) {
      newMaterial = mat;
      changes.push(`Primary material updated to ${mat}.`);
      break;
    }
  }

  if (changes.length === 0) {
    changes.push(`Logged refinement note: "${text.slice(0, 90)}". Specify dimensions (mm), %, wall thickness, or material to auto-update geometry.`);
  }

  const sx = newL / Math.max(1, oldL);
  const sz = newW / Math.max(1, oldW);
  const sy = newH / Math.max(1, oldH);
  const volScale = Math.max(0.3, Math.min(5, sx * sz * sy));

  const nextId = `${base.design.design_id.slice(0, 5)}r${Math.floor(Math.random() * 90 + 10)}`;
  const now = new Date().toISOString().replace(/Z$/, '');
  const primaryMat = newMaterial ?? base.design.components[0]?.material ?? MaterialType.PLA;

  const updated: FabricationResult = {
    ...base,
    result_id: nextId,
    generated_at: now,
    design: {
      ...base.design,
      design_id: nextId,
      title: base.design.title.includes('(Rev')
        ? base.design.title.replace(/\(Rev[^)]*\)/, `(Rev ${nextId.slice(-2)})`)
        : `${base.design.title} (Rev ${nextId.slice(-2)})`,
      overall_dimensions_mm: { length: newL, width: newW, height: newH },
      estimated_print_time_hours: Number((base.design.estimated_print_time_hours * Math.pow(volScale, 0.7)).toFixed(2)),
      estimated_total_cost_usd: Number((base.design.estimated_total_cost_usd * Math.pow(volScale, 0.8)).toFixed(2)),
      design_notes: [...base.design.design_notes.slice(0, 5), ...changes],
      created_at: now,
      components: base.design.components.map((c) => {
        const nextDims = { ...c.dimensions_mm };
        if ('length' in nextDims) nextDims.length = Number((nextDims.length * sx).toFixed(1));
        if ('width' in nextDims) nextDims.width = Number((nextDims.width * sz).toFixed(1));
        if ('height' in nextDims) nextDims.height = Number((nextDims.height * sy).toFixed(1));
        if ('diameter' in nextDims) nextDims.diameter = Number((nextDims.diameter * ((sx + sz) / 2)).toFixed(1));
        return {
          ...c,
          material: newMaterial ?? c.material,
          dimensions_mm: nextDims,
          cad: c.cad
            ? {
                ...c.cad,
                wall_thickness_mm: newWall ?? c.cad.wall_thickness_mm,
              }
            : undefined,
        };
      }),
    },
    plan: {
      ...base.plan,
      design_id: nextId,
      estimated_total_time_hours: Number((base.plan.estimated_total_time_hours * Math.pow(volScale, 0.7)).toFixed(1)),
      estimated_total_cost_usd: Number((base.plan.estimated_total_cost_usd * Math.pow(volScale, 0.8)).toFixed(2)),
      materials: base.plan.materials.map((matReq, i) => ({
        ...matReq,
        material: i === 0 && newMaterial ? newMaterial : matReq.material,
        quantity_grams: Number((matReq.quantity_grams * Math.pow(volScale, 0.85)).toFixed(1)),
        estimated_cost_usd: Number((matReq.estimated_cost_usd * Math.pow(volScale, 0.85)).toFixed(2)),
      })),
    },
  };

  const evalMetrics = runAnalyticalEvaluation(updated);
  updated.simulation = {
    ...updated.simulation,
    safety_factor: evalMetrics.factor_of_safety,
    max_temp_c: MATERIAL_THERMAL_LIMIT_C[primaryMat] ?? 70,
  };

  return { result: updated, changes };
}
