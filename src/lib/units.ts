export type UnitSystem = 'metric' | 'imperial';

const MM_PER_IN = 25.4;
const G_PER_OZ = 28.349523125;
const CM3_PER_IN3 = 16.387064;
const CM2_PER_IN2 = 6.4516;
const MPA_PER_KSI = 6.894757293;

export function mmToIn(mm: number): number {
  return mm / MM_PER_IN;
}

export function inToMm(inches: number): number {
  return inches * MM_PER_IN;
}

export function gToOz(grams: number): number {
  return grams / G_PER_OZ;
}

export function cToF(celsius: number): number {
  return celsius * (9 / 5) + 32;
}

export function mpaToKsi(mpa: number): number {
  return mpa / MPA_PER_KSI;
}

export function formatLength(mm: number, system: UnitSystem, decimals = 1): string {
  if (system === 'imperial') return `${mmToIn(mm).toFixed(Math.max(2, decimals))} in`;
  return `${mm.toFixed(decimals)} mm`;
}

export function formatDimensions(
  lengthMm: number,
  widthMm: number,
  heightMm: number,
  system: UnitSystem,
): string {
  if (system === 'imperial') {
    return `${mmToIn(lengthMm).toFixed(2)} × ${mmToIn(widthMm).toFixed(2)} × ${mmToIn(heightMm).toFixed(2)} in`;
  }
  return `${lengthMm.toFixed(0)} × ${widthMm.toFixed(0)} × ${heightMm.toFixed(0)} mm`;
}

export function formatMass(grams: number, system: UnitSystem): string {
  if (system === 'imperial') {
    const oz = gToOz(grams);
    return oz >= 16 ? `${(oz / 16).toFixed(2)} lb` : `${oz.toFixed(2)} oz`;
  }
  return grams >= 1000 ? `${(grams / 1000).toFixed(2)} kg` : `${grams.toFixed(1)} g`;
}

export function formatVolume(cm3: number, system: UnitSystem): string {
  if (system === 'imperial') return `${(cm3 / CM3_PER_IN3).toFixed(2)} in³`;
  return `${cm3.toFixed(1)} cm³`;
}

export function formatArea(cm2: number, system: UnitSystem): string {
  if (system === 'imperial') return `${(cm2 / CM2_PER_IN2).toFixed(1)} in²`;
  return `${cm2.toFixed(0)} cm²`;
}

export function formatStress(mpa: number, system: UnitSystem): string {
  if (system === 'imperial') return `${mpaToKsi(mpa).toFixed(2)} ksi`;
  return `${mpa.toFixed(2)} MPa`;
}

export function formatTemp(celsius: number, system: UnitSystem): string {
  if (system === 'imperial') return `${Math.round(cToF(celsius))} °F`;
  return `${Math.round(celsius)} °C`;
}
