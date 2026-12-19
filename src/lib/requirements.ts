export interface RequirementAnalysis {
  has_dimensions: boolean;
  has_material: boolean;
  has_environment: boolean;
  has_load: boolean;
  detected_language_hint: string;
  extracted_dims_mm: number[];
  clarification_questions: string[];
  completeness_pct: number;
}

const DIM_REGEX = /(\d+(?:\.\d+)?)\s*(mm|cm|in(?:ch)?)/gi;
const MATERIAL_WORDS = [
  'pla', 'abs', 'petg', 'nylon', 'tpu', 'resin', 'carbon', 'aluminum', 'aluminium',
  'steel', 'titanium', 'copper', 'brass', 'wood', 'peek', 'metal', 'plastic',
];
const ENV_WORDS = ['outdoor', 'indoor', 'weatherproof', 'waterproof', 'heat', 'temp', 'chemical', 'food', 'sun', 'cold', '°c', 'marine'];
const LOAD_WORDS = ['load', 'weight', 'kg', 'newton', 'hold', 'support', 'torque', 'pressure', 'structural', 'heavy'];

export function analyzeRequirements(idea: string): RequirementAnalysis {
  const lower = idea.toLowerCase();
  const dimMatches = Array.from(idea.matchAll(DIM_REGEX));
  const dimsMm = dimMatches.map((m) => {
    const val = parseFloat(m[1]);
    const unit = m[2].toLowerCase();
    return unit === 'cm' ? val * 10 : unit.startsWith('in') ? val * 25.4 : val;
  });

  const hasDimensions = dimsMm.length > 0;
  const hasMaterial = MATERIAL_WORDS.some((w) => lower.includes(w));
  const hasEnvironment = ENV_WORDS.some((w) => lower.includes(w));
  const hasLoad = LOAD_WORDS.some((w) => lower.includes(w));

  // Basic non-ASCII script hint for multi-language awareness
  const hasNonLatin = /[^\u0000-\u007F]/.test(idea);
  const langHint = hasNonLatin ? 'Multilingual input detected (best processed via Gemini AI)' : 'English';

  const questions: string[] = [];
  if (!hasDimensions) {
    questions.push('What are the target outer dimensions (length × width × height in mm)?');
  }
  if (!hasMaterial) {
    questions.push('Do you prefer a polymer (PLA/PETG/Nylon), resin, composite, or metal?');
  }
  if (!hasEnvironment) {
    questions.push('Where will it operate (indoor ambient, outdoor UV/rain, or elevated heat)?');
  }
  if (!hasLoad) {
    questions.push('What static load or mechanical force must it support?');
  }

  const hits = [hasDimensions, hasMaterial, hasEnvironment, hasLoad].filter(Boolean).length;
  return {
    has_dimensions: hasDimensions,
    has_material: hasMaterial,
    has_environment: hasEnvironment,
    has_load: hasLoad,
    detected_language_hint: langHint,
    extracted_dims_mm: dimsMm,
    clarification_questions: questions,
    completeness_pct: hits * 25,
  };
}
