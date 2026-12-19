import { CadShapeType } from './models.ts';
import type { ComponentSpec, FabricationResult } from './models.ts';
import { getMaterialProfile } from './materialDatabase.ts';
import type { MaterialProfile } from './materialDatabase.ts';

export interface ComponentMassProperties {
  name: string;
  material: string;
  quantity: number;
  volume_cm3: number;
  surface_area_cm2: number;
  mass_g: number;
  centroid_mm: [number, number, number];
}

export interface AssemblyMassProperties {
  basis: 'analytical';
  total_volume_cm3: number;
  total_surface_area_cm2: number;
  total_mass_g: number;
  center_of_mass_mm: [number, number, number];
  inertia_g_mm2: { ixx: number; iyy: number; izz: number };
  bounding_box_mm: { length: number; width: number; height: number };
  components: ComponentMassProperties[];
  provenance_note: string;
}

function estimateSingleComponent(c: ComponentSpec, customMaterials?: MaterialProfile[]) {
  const mat = getMaterialProfile(c.material, customMaterials);
  const shape = c.cad?.shape ?? CadShapeType.ENCLOSURE_SHELL;
  const L = Math.max(4, c.dimensions_mm.length ?? c.dimensions_mm.diameter ?? 60);
  const W = Math.max(4, c.dimensions_mm.width ?? c.dimensions_mm.diameter ?? 50);
  const H = Math.max(2, c.dimensions_mm.height ?? 12);
  const t = Math.max(1.2, Math.min(Math.min(L, W) * 0.25, c.cad?.wall_thickness_mm ?? 3.2));

  let volumeMm3: number;
  let areaMm2: number;
  let ixLocal: number;
  let iyLocal: number;
  let izLocal: number;

  if (
    shape === CadShapeType.SPUR_GEAR ||
    shape === CadShapeType.PENDANT_MEDALLION ||
    shape === CadShapeType.CYLINDER_HUB
  ) {
    const r = (c.dimensions_mm.diameter ?? Math.max(L, W)) / 2;
    const fillFactor = shape === CadShapeType.SPUR_GEAR ? 0.72 : shape === CadShapeType.CYLINDER_HUB ? 0.78 : 0.92;
    volumeMm3 = Math.PI * r * r * H * fillFactor;
    areaMm2 = 2 * Math.PI * r * r * fillFactor + 2 * Math.PI * r * H * 1.15;
    // Cylinder inertia factors (normalized by mass later)
    ixLocal = (1 / 12) * (3 * r * r + H * H);
    iyLocal = (1 / 2) * r * r;
    izLocal = ixLocal;
  } else if (shape === CadShapeType.ENCLOSURE_SHELL || shape === CadShapeType.FRAME_HOUSING) {
    const iL = Math.max(2, L - 2 * t);
    const iW = Math.max(2, W - 2 * t);
    const iH = Math.max(1, H - t);
    volumeMm3 = Math.max(L * W * H * 0.12, L * W * H - iL * iW * iH);
    areaMm2 = 2 * (L * W + L * H + W * H) + 2 * (iL * iH + iW * iH);
    ixLocal = (1 / 12) * (W * W + H * H);
    iyLocal = (1 / 12) * (L * L + H * H);
    izLocal = (1 / 12) * (L * L + W * W);
  } else if (shape === CadShapeType.L_BRACKET) {
    const legA = L * t * W;
    const legB = Math.max(0, H - t) * t * W;
    volumeMm3 = legA + legB;
    areaMm2 = 2 * (L * W + H * W + t * (L + H));
    ixLocal = (1 / 12) * (W * W + H * H);
    iyLocal = (1 / 12) * (L * L + H * H);
    izLocal = (1 / 12) * (L * L + W * W);
  } else {
    // Solid plate / lid / stand / tray approximation
    const fill = shape === CadShapeType.STAND_CRADLE ? 0.42 : shape === CadShapeType.PCB_TRAY ? 0.62 : 0.92;
    volumeMm3 = L * W * H * fill;
    areaMm2 = 2 * (L * W + L * H + W * H);
    ixLocal = (1 / 12) * (W * W + H * H);
    iyLocal = (1 / 12) * (L * L + H * H);
    izLocal = (1 / 12) * (L * L + W * W);
  }

  // Printed polymer parts typically use partial infill (~30–40%) internally
  const effectiveFill =
    mat.category === 'polymer' || mat.category === 'engineering_plastic' ? 0.68 : 1.0;

  const qty = Math.max(1, c.quantity || 1);
  const singleVolCm3 = (volumeMm3 / 1000) * effectiveFill;
  const totalVolCm3 = singleVolCm3 * qty;
  const totalAreaCm2 = (areaMm2 / 100) * qty;
  const totalMassG = totalVolCm3 * mat.density_g_cm3;
  const off = c.cad?.offset_mm ?? [0, 0, 0];

  return {
    spec: {
      name: c.name,
      material: mat.name,
      quantity: qty,
      volume_cm3: Number(totalVolCm3.toFixed(2)),
      surface_area_cm2: Number(totalAreaCm2.toFixed(1)),
      mass_g: Number(totalMassG.toFixed(2)),
      centroid_mm: [off[0], off[1] + H / 2, off[2]] as [number, number, number],
    },
    rawMass: totalMassG,
    rawVol: totalVolCm3,
    rawArea: totalAreaCm2,
    ixLocal,
    iyLocal,
    izLocal,
  };
}

/**
 * Computes analytical assembly mass properties, center of mass, and principal
 * moments of inertia using the parallel-axis theorem.
 */
export function computeMassProperties(
  result: FabricationResult,
  customMaterials?: MaterialProfile[],
): AssemblyMassProperties {
  const entries = result.design.components.map((c) =>
    estimateSingleComponent(c, customMaterials),
  );

  let totalMass = 0;
  let totalVol = 0;
  let totalArea = 0;
  let wx = 0;
  let wy = 0;
  let wz = 0;

  for (const e of entries) {
    totalMass += e.rawMass;
    totalVol += e.rawVol;
    totalArea += e.rawArea;
    wx += e.rawMass * e.spec.centroid_mm[0];
    wy += e.rawMass * e.spec.centroid_mm[1];
    wz += e.rawMass * e.spec.centroid_mm[2];
  }

  const safeMass = Math.max(0.01, totalMass);
  const comX = wx / safeMass;
  const comY = wy / safeMass;
  const comZ = wz / safeMass;

  // Parallel-axis theorem: I = sum(I_local + m * d^2)
  let ixx = 0;
  let iyy = 0;
  let izz = 0;
  for (const e of entries) {
    const dx = e.spec.centroid_mm[0] - comX;
    const dy = e.spec.centroid_mm[1] - comY;
    const dz = e.spec.centroid_mm[2] - comZ;
    ixx += e.rawMass * (e.ixLocal + dy * dy + dz * dz);
    iyy += e.rawMass * (e.iyLocal + dx * dx + dz * dz);
    izz += e.rawMass * (e.izLocal + dx * dx + dy * dy);
  }

  const dims = result.design.overall_dimensions_mm;
  return {
    basis: 'analytical',
    total_volume_cm3: Number(totalVol.toFixed(2)),
    total_surface_area_cm2: Number(totalArea.toFixed(1)),
    total_mass_g: Number(totalMass.toFixed(1)),
    center_of_mass_mm: [
      Number(comX.toFixed(1)),
      Number(comY.toFixed(1)),
      Number(comZ.toFixed(1)),
    ],
    inertia_g_mm2: {
      ixx: Math.round(ixx),
      iyy: Math.round(iyy),
      izz: Math.round(izz),
    },
    bounding_box_mm: {
      length: Number((dims.length ?? 100).toFixed(1)),
      width: Number((dims.width ?? 80).toFixed(1)),
      height: Number((dims.height ?? 40).toFixed(1)),
    },
    components: entries.map((e) => e.spec),
    provenance_note:
      'Analytical geometric approximation (effective solid/shell volume with 0.68 fill factor on printed polymers). Verify exact mass properties on B-Rep CAD prior to balance-critical builds.',
  };
}
