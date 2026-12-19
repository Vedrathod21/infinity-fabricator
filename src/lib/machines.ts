import { ManufacturingProcess } from './models.ts';

export interface MachineProfile {
  id: string;
  name: string;
  process: ManufacturingProcess;
  build_volume_mm: { x: number; y: number; z: number };
  tolerance_mm: number;
  min_wall_mm: number;
  hourly_rate_usd: number;
  is_custom?: boolean;
  notes: string;
}

export const DEFAULT_MACHINE_PROFILES: MachineProfile[] = [
  {
    id: 'fdm_desktop_250',
    name: 'Desktop CoreXY FDM (250³)',
    process: ManufacturingProcess.FDM_3D_PRINT,
    build_volume_mm: { x: 250, y: 250, z: 250 },
    tolerance_mm: 0.25,
    min_wall_mm: 1.2,
    hourly_rate_usd: 4.5,
    notes: '0.4mm hardened nozzle, enclosed chamber up to 60°C, PLA/PETG/ABS/PA-CF.',
  },
  {
    id: 'fdm_large_400',
    name: 'Large-Format FDM (400³)',
    process: ManufacturingProcess.FDM_3D_PRINT,
    build_volume_mm: { x: 400, y: 400, z: 400 },
    tolerance_mm: 0.35,
    min_wall_mm: 1.6,
    hourly_rate_usd: 9.0,
    notes: '0.6mm nozzle for rapid structural enclosures and large jigs.',
  },
  {
    id: 'sla_precision',
    name: 'Precision SLA Printer',
    process: ManufacturingProcess.SLA_3D_PRINT,
    build_volume_mm: { x: 192, y: 120, z: 200 },
    tolerance_mm: 0.08,
    min_wall_mm: 0.8,
    hourly_rate_usd: 11.0,
    notes: '50-micron layer cure resolution for jewelry masters and tight fits.',
  },
  {
    id: 'cnc_3axis',
    name: '3-Axis Desktop CNC Mill',
    process: ManufacturingProcess.CNC_MILLING,
    build_volume_mm: { x: 300, y: 200, z: 100 },
    tolerance_mm: 0.05,
    min_wall_mm: 1.5,
    hourly_rate_usd: 38.0,
    notes: 'Aluminum 6061, brass, copper, steel (light passes), and engineering plastics.',
  },
  {
    id: 'laser_co2',
    name: 'CO2 Laser Cutter (600×400)',
    process: ManufacturingProcess.LASER_CUT,
    build_volume_mm: { x: 600, y: 400, z: 15 },
    tolerance_mm: 0.15,
    min_wall_mm: 2.0,
    hourly_rate_usd: 18.0,
    notes: '2D profile cutting for Baltic birch plywood, acrylic, and thin sheet goods.',
  },
];

export interface FitCheckResult {
  machine: MachineProfile;
  fits_all_parts: boolean;
  oversized_parts: Array<{ name: string; dims: string; reason: string }>;
  process_mismatch_parts: Array<{ name: string; expected: string }>;
  wall_warnings: Array<{ name: string; wall_mm: number; min_mm: number }>;
}

export function checkMachineFit(
  components: Array<{
    name: string;
    dimensions_mm: Record<string, number>;
    process: ManufacturingProcess;
    cad?: { wall_thickness_mm?: number };
  }>,
  machine: MachineProfile,
): FitCheckResult {
  const oversized: FitCheckResult['oversized_parts'] = [];
  const mismatches: FitCheckResult['process_mismatch_parts'] = [];
  const walls: FitCheckResult['wall_warnings'] = [];

  for (const c of components) {
    const lx = c.dimensions_mm.length ?? c.dimensions_mm.diameter ?? 0;
    const wy = c.dimensions_mm.width ?? c.dimensions_mm.diameter ?? 0;
    const hz = c.dimensions_mm.height ?? 0;

    // Sort X/Y against machine X/Y assuming 90deg XY rotation is allowed
    const partXY = [lx, wy].sort((a, b) => b - a);
    const bedXY = [machine.build_volume_mm.x, machine.build_volume_mm.y].sort((a, b) => b - a);

    if (partXY[0] > bedXY[0] || partXY[1] > bedXY[1] || hz > machine.build_volume_mm.z) {
      oversized.push({
        name: c.name,
        dims: `${lx.toFixed(0)} × ${wy.toFixed(0)} × ${hz.toFixed(0)} mm`,
        reason: `Exceeds ${machine.build_volume_mm.x} × ${machine.build_volume_mm.y} × ${machine.build_volume_mm.z} mm envelope`,
      });
    }

    if (c.process !== machine.process) {
      mismatches.push({ name: c.name, expected: c.process });
    }

    if (c.cad?.wall_thickness_mm !== undefined && c.cad.wall_thickness_mm < machine.min_wall_mm) {
      walls.push({
        name: c.name,
        wall_mm: c.cad.wall_thickness_mm,
        min_mm: machine.min_wall_mm,
      });
    }
  }

  return {
    machine,
    fits_all_parts: oversized.length === 0,
    oversized_parts: oversized,
    process_mismatch_parts: mismatches,
    wall_warnings: walls,
  };
}
