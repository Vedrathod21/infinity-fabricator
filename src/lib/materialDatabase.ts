import { ManufacturingProcess, MaterialType } from './models.ts';

export interface MaterialProfile {
  id: string;
  name: string;
  category: 'polymer' | 'elastomer' | 'resin' | 'composite' | 'metal' | 'natural' | 'engineering_plastic' | 'custom';
  density_g_cm3: number;
  tensile_strength_mpa: number;
  yield_strength_mpa: number;
  elastic_modulus_gpa: number;
  thermal_conductivity_w_mk: number;
  melting_or_tg_temp_c: number;
  max_operating_temp_c: number;
  chemical_resistance: 'low' | 'moderate' | 'high' | 'excellent';
  cost_per_kg_usd: number;
  compatible_processes: ManufacturingProcess[];
  summary: string;
  data_source: string;
  uncertainty_note: string;
  is_custom?: boolean;
}

export const MATERIAL_DATABASE: MaterialProfile[] = [
  {
    id: MaterialType.PLA,
    name: 'PLA (Polylactic Acid)',
    category: 'polymer',
    density_g_cm3: 1.24,
    tensile_strength_mpa: 50,
    yield_strength_mpa: 45,
    elastic_modulus_gpa: 3.1,
    thermal_conductivity_w_mk: 0.13,
    melting_or_tg_temp_c: 60,
    max_operating_temp_c: 55,
    chemical_resistance: 'low',
    cost_per_kg_usd: 25,
    compatible_processes: [ManufacturingProcess.FDM_3D_PRINT],
    summary: 'Rigid, low-warp prototyping thermoplastic ideal for indoor visual and fit-check parts.',
    data_source: 'NatureWorks Ingeo 4043D & ASTM D638 reference datasheet',
    uncertainty_note: 'Printed Z-axis strength is typically 35–55% lower than datasheet bulk values.',
  },
  {
    id: MaterialType.ABS,
    name: 'ABS (Acrylonitrile Butadiene Styrene)',
    category: 'polymer',
    density_g_cm3: 1.04,
    tensile_strength_mpa: 42,
    yield_strength_mpa: 36,
    elastic_modulus_gpa: 2.1,
    thermal_conductivity_w_mk: 0.18,
    melting_or_tg_temp_c: 105,
    max_operating_temp_c: 88,
    chemical_resistance: 'moderate',
    cost_per_kg_usd: 30,
    compatible_processes: [ManufacturingProcess.FDM_3D_PRINT, ManufacturingProcess.INJECTION_MOLD],
    summary: 'Impact-tolerant thermoplastic suited for durable housings and moderate heat environments.',
    data_source: 'SABIC Cycolac MG94 / MatWeb typical molded & FDM values',
    uncertainty_note: 'Requires enclosed chamber during FDM printing to prevent warping and fumes.',
  },
  {
    id: MaterialType.PETG,
    name: 'PETG (Glycol-Modified PET)',
    category: 'polymer',
    density_g_cm3: 1.27,
    tensile_strength_mpa: 50,
    yield_strength_mpa: 44,
    elastic_modulus_gpa: 2.2,
    thermal_conductivity_w_mk: 0.2,
    melting_or_tg_temp_c: 80,
    max_operating_temp_c: 72,
    chemical_resistance: 'high',
    cost_per_kg_usd: 35,
    compatible_processes: [ManufacturingProcess.FDM_3D_PRINT, ManufacturingProcess.INJECTION_MOLD],
    summary: 'Weather- and moisture-resistant thermoplastic with strong interlayer adhesion.',
    data_source: 'Eastman Amphora / Prusament PETG datasheet',
    uncertainty_note: 'Creep under sustained static load can reduce long-term tolerance stability.',
  },
  {
    id: MaterialType.NYLON,
    name: 'Nylon PA12',
    category: 'engineering_plastic',
    density_g_cm3: 1.01,
    tensile_strength_mpa: 48,
    yield_strength_mpa: 40,
    elastic_modulus_gpa: 1.75,
    thermal_conductivity_w_mk: 0.25,
    melting_or_tg_temp_c: 178,
    max_operating_temp_c: 110,
    chemical_resistance: 'excellent',
    cost_per_kg_usd: 60,
    compatible_processes: [ManufacturingProcess.FDM_3D_PRINT, ManufacturingProcess.INJECTION_MOLD],
    summary: 'Low-friction, fatigue-resistant polyamide tailored for gears, hinges, and snap-fits.',
    data_source: 'Evonik Vestamid PA12 / EOS PA 2200 reference',
    uncertainty_note: 'Hygroscopic: moisture absorption softens modulus by up to 20–30%.',
  },
  {
    id: 'TPU',
    name: 'TPU 95A (Thermoplastic Polyurethane)',
    category: 'elastomer',
    density_g_cm3: 1.21,
    tensile_strength_mpa: 39,
    yield_strength_mpa: 12,
    elastic_modulus_gpa: 0.08,
    thermal_conductivity_w_mk: 0.19,
    melting_or_tg_temp_c: 165,
    max_operating_temp_c: 80,
    chemical_resistance: 'high',
    cost_per_kg_usd: 48,
    compatible_processes: [ManufacturingProcess.FDM_3D_PRINT, ManufacturingProcess.INJECTION_MOLD],
    summary: 'Abrasion-resistant flexible elastomer for gaskets, vibration dampers, and grips.',
    data_source: 'BASF Elastollan 1195A reference datasheet',
    uncertainty_note: 'Non-linear hyperelastic stress-strain behavior; linear modulus applies only at low strain.',
  },
  {
    id: MaterialType.RESIN,
    name: 'SLA Photopolymer Resin (Tough)',
    category: 'resin',
    density_g_cm3: 1.12,
    tensile_strength_mpa: 55,
    yield_strength_mpa: 45,
    elastic_modulus_gpa: 2.3,
    thermal_conductivity_w_mk: 0.16,
    melting_or_tg_temp_c: 73,
    max_operating_temp_c: 62,
    chemical_resistance: 'moderate',
    cost_per_kg_usd: 80,
    compatible_processes: [ManufacturingProcess.SLA_3D_PRINT],
    summary: 'High-detail isotropic photopolymer for jewelry masters, micro-optics, and fine enclosures.',
    data_source: 'Formlabs Tough 2000 post-cured reference range',
    uncertainty_note: 'UV exposure and incomplete post-curing significantly shift brittleness and HDT.',
  },
  {
    id: MaterialType.CARBON_FIBER,
    name: 'Carbon Fiber Composite (PA-CF)',
    category: 'composite',
    density_g_cm3: 1.35,
    tensile_strength_mpa: 115,
    yield_strength_mpa: 95,
    elastic_modulus_gpa: 12.5,
    thermal_conductivity_w_mk: 0.9,
    melting_or_tg_temp_c: 195,
    max_operating_temp_c: 145,
    chemical_resistance: 'excellent',
    cost_per_kg_usd: 140,
    compatible_processes: [ManufacturingProcess.FDM_3D_PRINT, ManufacturingProcess.CNC_MILLING],
    summary: 'High stiffness-to-weight composite for UAV arms, robotics links, and aerospace fixtures.',
    data_source: 'Short-fiber PA12-CF20 & quasi-isotropic laminate midpoint',
    uncertainty_note: 'Highly anisotropic; directional layup or print orientation dominates real stiffness.',
  },
  {
    id: MaterialType.ALUMINUM,
    name: 'Aluminum 6061-T6',
    category: 'metal',
    density_g_cm3: 2.7,
    tensile_strength_mpa: 310,
    yield_strength_mpa: 276,
    elastic_modulus_gpa: 68.9,
    thermal_conductivity_w_mk: 167,
    melting_or_tg_temp_c: 582,
    max_operating_temp_c: 200,
    chemical_resistance: 'high',
    cost_per_kg_usd: 22,
    compatible_processes: [ManufacturingProcess.CNC_MILLING, ManufacturingProcess.LASER_CUT, ManufacturingProcess.CASTING],
    summary: 'Industry-standard structural light alloy with high machinability and thermal dissipation.',
    data_source: 'ASM Aerospace Specification Metals — 6061-T6',
    uncertainty_note: 'Machining waste factor (buy-to-fly ratio) raises finished part cost above raw billet price.',
  },
  {
    id: MaterialType.STEEL,
    name: 'Stainless Steel 304',
    category: 'metal',
    density_g_cm3: 8.0,
    tensile_strength_mpa: 515,
    yield_strength_mpa: 215,
    elastic_modulus_gpa: 193,
    thermal_conductivity_w_mk: 16.2,
    melting_or_tg_temp_c: 1400,
    max_operating_temp_c: 450,
    chemical_resistance: 'excellent',
    cost_per_kg_usd: 28,
    compatible_processes: [ManufacturingProcess.CNC_MILLING, ManufacturingProcess.LASER_CUT, ManufacturingProcess.CASTING],
    summary: 'Corrosion-resistant austenitic steel for shafts, brackets, food-grade and heavy hardware.',
    data_source: 'ASTM A240 / ASM 304 annealed reference',
    uncertainty_note: 'Work-hardens quickly during milling; tool wear increases machining cycle time.',
  },
  {
    id: MaterialType.TITANIUM,
    name: 'Titanium Ti-6Al-4V (Grade 5)',
    category: 'metal',
    density_g_cm3: 4.43,
    tensile_strength_mpa: 950,
    yield_strength_mpa: 880,
    elastic_modulus_gpa: 113.8,
    thermal_conductivity_w_mk: 6.7,
    melting_or_tg_temp_c: 1604,
    max_operating_temp_c: 350,
    chemical_resistance: 'excellent',
    cost_per_kg_usd: 195,
    compatible_processes: [ManufacturingProcess.CNC_MILLING],
    summary: 'Exceptional specific strength and biocompatibility for aerospace and medical hardware.',
    data_source: 'ASM Ti-6Al-4V annealed specification',
    uncertainty_note: 'Low thermal conductivity requires flood coolant and reduced cutting speeds.',
  },
  {
    id: 'Copper',
    name: 'Copper C110 (ETP)',
    category: 'metal',
    density_g_cm3: 8.96,
    tensile_strength_mpa: 220,
    yield_strength_mpa: 120,
    elastic_modulus_gpa: 117,
    thermal_conductivity_w_mk: 391,
    melting_or_tg_temp_c: 1083,
    max_operating_temp_c: 260,
    chemical_resistance: 'moderate',
    cost_per_kg_usd: 42,
    compatible_processes: [ManufacturingProcess.CNC_MILLING, ManufacturingProcess.CASTING],
    summary: 'Benchmark thermal and electrical conductor for heat sinks, busbars, and RF shields.',
    data_source: 'CDA C11000 reference datasheet',
    uncertainty_note: 'Oxidizes in humid air without tin, nickel, or conformal plating.',
  },
  {
    id: 'Brass',
    name: 'Brass C360 (Free-Machining)',
    category: 'metal',
    density_g_cm3: 8.5,
    tensile_strength_mpa: 400,
    yield_strength_mpa: 310,
    elastic_modulus_gpa: 97,
    thermal_conductivity_w_mk: 115,
    melting_or_tg_temp_c: 885,
    max_operating_temp_c: 220,
    chemical_resistance: 'moderate',
    cost_per_kg_usd: 36,
    compatible_processes: [ManufacturingProcess.CNC_MILLING, ManufacturingProcess.CASTING],
    summary: 'Precision free-machining alloy ideal for threaded inserts, bushings, and luxury accents.',
    data_source: 'CDA C36000 half-hard reference',
    uncertainty_note: 'Contains trace lead in standard C360 grade; specify lead-free alloys for potable use.',
  },
  {
    id: MaterialType.WOOD,
    name: 'Birch Plywood (Baltic)',
    category: 'natural',
    density_g_cm3: 0.68,
    tensile_strength_mpa: 40,
    yield_strength_mpa: 28,
    elastic_modulus_gpa: 10.5,
    thermal_conductivity_w_mk: 0.14,
    melting_or_tg_temp_c: 250,
    max_operating_temp_c: 100,
    chemical_resistance: 'low',
    cost_per_kg_usd: 12,
    compatible_processes: [ManufacturingProcess.LASER_CUT, ManufacturingProcess.CNC_MILLING],
    summary: 'Low-cost cross-laminated sheet stock for enclosures, jigs, and architectural prototypes.',
    data_source: 'Finnish Forest Industries Baltic Birch handbook',
    uncertainty_note: 'Natural grain variability causes ±20% variance in bending stiffness.',
  },
  {
    id: 'PEEK',
    name: 'PEEK (Polyether Ether Ketone)',
    category: 'engineering_plastic',
    density_g_cm3: 1.32,
    tensile_strength_mpa: 98,
    yield_strength_mpa: 92,
    elastic_modulus_gpa: 3.9,
    thermal_conductivity_w_mk: 0.25,
    melting_or_tg_temp_c: 343,
    max_operating_temp_c: 250,
    chemical_resistance: 'excellent',
    cost_per_kg_usd: 320,
    compatible_processes: [ManufacturingProcess.FDM_3D_PRINT, ManufacturingProcess.CNC_MILLING, ManufacturingProcess.INJECTION_MOLD],
    summary: 'Ultra-high-temperature aerospace polymer replacing machined metals in harsh chemicals.',
    data_source: 'Victrex PEEK 450G reference datasheet',
    uncertainty_note: 'FDM printing demands 380–410°C hotend and actively heated 120°C+ build chamber.',
  },
];

export function getMaterialProfile(
  materialName: string,
  customMaterials: MaterialProfile[] = [],
): MaterialProfile {
  const norm = materialName.trim().toLowerCase();
  const all = [...customMaterials, ...MATERIAL_DATABASE];
  return (
    all.find(
      (m) =>
        m.id.toLowerCase() === norm ||
        m.name.toLowerCase().includes(norm),
    ) ?? MATERIAL_DATABASE[0]
  );
}

export function specificStrength(profile: MaterialProfile): number {
  return Number((profile.yield_strength_mpa / Math.max(0.1, profile.density_g_cm3)).toFixed(1));
}

export function costPerStrengthUnit(profile: MaterialProfile): number {
  // USD per kg per 100 MPa yield strength (lower is better value)
  return Number(((profile.cost_per_kg_usd / Math.max(1, profile.yield_strength_mpa)) * 100).toFixed(2));
}

export interface MaterialRecommendation {
  profile: MaterialProfile;
  score: number;
  rationale: string;
}

export function recommendMaterials(params: {
  maxTempC?: number;
  minYieldMpa?: number;
  maxCostPerKg?: number;
  outdoor?: boolean;
  chemicalExposure?: boolean;
  preferLightweight?: boolean;
  customMaterials?: MaterialProfile[];
}): MaterialRecommendation[] {
  const all = [...(params.customMaterials ?? []), ...MATERIAL_DATABASE];
  return all
    .map((m) => {
      let score = 50;
      const reasons: string[] = [];

      if (params.maxTempC && m.max_operating_temp_c >= params.maxTempC) {
        score += 18;
        reasons.push(`Rated to ${m.max_operating_temp_c}°C`);
      } else if (params.maxTempC) {
        score -= 30;
      }

      if (params.minYieldMpa && m.yield_strength_mpa >= params.minYieldMpa) {
        score += 16;
        reasons.push(`${m.yield_strength_mpa} MPa yield`);
      } else if (params.minYieldMpa) {
        score -= 22;
      }

      if (params.maxCostPerKg && m.cost_per_kg_usd <= params.maxCostPerKg) {
        score += 12;
        reasons.push(`$${m.cost_per_kg_usd}/kg within budget`);
      } else if (params.maxCostPerKg) {
        score -= 18;
      }

      if (params.outdoor || params.chemicalExposure) {
        if (m.chemical_resistance === 'excellent') {
          score += 14;
          reasons.push('Excellent chemical/weather resistance');
        } else if (m.chemical_resistance === 'high') {
          score += 8;
          reasons.push('High weather resistance');
        } else {
          score -= 14;
        }
      }

      if (params.preferLightweight) {
        const sp = specificStrength(m);
        if (sp >= 55) {
          score += 14;
          reasons.push(`High specific strength (${sp})`);
        } else if (m.density_g_cm3 < 1.3) {
          score += 6;
          reasons.push(`Low density (${m.density_g_cm3} g/cm³)`);
        }
      }

      if (reasons.length === 0) {
        reasons.push(`Balanced baseline (${m.yield_strength_mpa} MPa, $${m.cost_per_kg_usd}/kg)`);
      }

      return {
        profile: m,
        score: Math.max(0, Math.min(100, Math.round(score))),
        rationale: reasons.join(' · '),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}
