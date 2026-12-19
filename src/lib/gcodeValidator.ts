import type { MachineProfile } from './machines.ts';

export interface GcodeValidationReport {
  safe_to_preview: boolean;
  line_count: number;
  has_mm_units: boolean;
  has_absolute_mode: boolean;
  has_homing: boolean;
  max_x_mm: number;
  max_y_mm: number;
  max_z_mm: number;
  warnings: string[];
  errors: string[];
}

/**
 * Deterministic safety & compatibility validator for starter G-code toolpaths.
 * Never authorizes automatic machine execution — flags missing safety headers,
 * out-of-envelope moves, or extreme temperature commands.
 */
export function validateGcode(gcode: string, machine?: MachineProfile): GcodeValidationReport {
  const lines = gcode.split(/\r?\n/);
  let hasMm = false;
  let hasAbs = false;
  let hasHome = false;
  let maxX = 0;
  let maxY = 0;
  let maxZ = 0;
  const warnings: string[] = [];
  const errors: string[] = [];

  for (const raw of lines) {
    const code = raw.split(';')[0].trim().toUpperCase();
    if (!code) continue;

    if (/\bG21\b/.test(code)) hasMm = true;
    if (/\bG20\b/.test(code)) warnings.push('Inch mode (G20) detected — confirm machine units before running.');
    if (/\bG90\b/.test(code)) hasAbs = true;
    if (/\bG28\b/.test(code)) hasHome = true;

    const xMatch = code.match(/\bX(-?\d+(?:\.\d+)?)/);
    const yMatch = code.match(/\bY(-?\d+(?:\.\d+)?)/);
    const zMatch = code.match(/\bZ(-?\d+(?:\.\d+)?)/);
    if (xMatch) maxX = Math.max(maxX, Math.abs(Number(xMatch[1])));
    if (yMatch) maxY = Math.max(maxY, Math.abs(Number(yMatch[1])));
    if (zMatch) maxZ = Math.max(maxZ, Math.abs(Number(zMatch[1])));

    const tempMatch = code.match(/\bM1(?:04|09)\s+S(\d+(?:\.\d+)?)/);
    if (tempMatch && Number(tempMatch[1]) > 320) {
      errors.push(`Hotend temperature command (${tempMatch[1]}°C) exceeds safe standard polymer limit (320°C).`);
    }
    const bedMatch = code.match(/\bM1(?:40|90)\s+S(\d+(?:\.\d+)?)/);
    if (bedMatch && Number(bedMatch[1]) > 130) {
      errors.push(`Heated bed command (${bedMatch[1]}°C) exceeds standard safe limit (130°C).`);
    }
  }

  if (!hasMm) warnings.push('Missing G21 (millimeter units) header.');
  if (!hasAbs) warnings.push('Missing G90 (absolute positioning) header.');
  if (!hasHome) warnings.push('Missing G28 (axis homing) before motion commands.');

  if (machine) {
    if (maxX > machine.build_volume_mm.x) {
      errors.push(`X travel (${maxX.toFixed(1)} mm) exceeds ${machine.name} limit (${machine.build_volume_mm.x} mm).`);
    }
    if (maxY > machine.build_volume_mm.y) {
      errors.push(`Y travel (${maxY.toFixed(1)} mm) exceeds ${machine.name} limit (${machine.build_volume_mm.y} mm).`);
    }
    if (maxZ > machine.build_volume_mm.z) {
      errors.push(`Z travel (${maxZ.toFixed(1)} mm) exceeds ${machine.name} limit (${machine.build_volume_mm.z} mm).`);
    }
  }

  warnings.push('Starter header/preview only — slice with PrusaSlicer/OrcaSlicer/Cura and supervise first layer.');

  return {
    safe_to_preview: errors.length === 0,
    line_count: lines.length,
    has_mm_units: hasMm,
    has_absolute_mode: hasAbs,
    has_homing: hasHome,
    max_x_mm: Number(maxX.toFixed(1)),
    max_y_mm: Number(maxY.toFixed(1)),
    max_z_mm: Number(maxZ.toFixed(1)),
    warnings,
    errors,
  };
}
