export interface ExternalAdapterStatus {
  id: string;
  name: string;
  category: 'cad_kernel' | 'fem_solver' | 'slicer';
  status: 'unavailable' | 'available';
  supported_formats: string[];
  reason: string;
}

export const EXTERNAL_INTEGRATIONS: ExternalAdapterStatus[] = [
  {
    id: 'cadquery_occ',
    name: 'CadQuery / OpenCASCADE',
    category: 'cad_kernel',
    status: 'unavailable',
    supported_formats: ['STEP', 'IGES', '3MF'],
    reason: 'Native Python/C++ B-Rep kernel not installed in the Node.js runtime container. Parametric STL, OBJ, GLB, DXF, and SVG are generated directly in-app.',
  },
  {
    id: 'calculix_elmer',
    name: 'CalculiX / Elmer FEM',
    category: 'fem_solver',
    status: 'unavailable',
    supported_formats: ['INP', 'VTK', 'FRD'],
    reason: 'External finite-element solver binary is not installed in this container. Analytical bending, gear tooth, and thermal margin approximations are computed locally.',
  },
  {
    id: 'prusaslicer_orcaslicer',
    name: 'PrusaSlicer / OrcaSlicer / Cura CLI',
    category: 'slicer',
    status: 'unavailable',
    supported_formats: ['G-code', '3MF'],
    reason: 'External slicer CLI not installed. Toolpath preview G-code files are clearly marked as starter previews and must be re-sliced for your specific machine before execution.',
  },
];

export const MULTI_AGENT_PIPELINE = [
  { id: 'req', name: 'Requirement Analysis Agent', mode: 'Deterministic + Optional AI', responsibility: 'Extracts dimensions, loads, environment, and missing clarification questions.' },
  { id: 'design', name: 'Product Design Agent', mode: 'Gemini AI / Parametric Core', responsibility: 'Decomposes concepts into ordered sub-assemblies and parametric CAD shapes.' },
  { id: 'cad', name: 'CAD Generation Agent', mode: 'Three.js Procedural Kernel', responsibility: 'Synthesizes beveled extrusions, spur gears, brackets, shells, STL/OBJ/GLB, and DXF/SVG.' },
  { id: 'mat', name: 'Material Intelligence Agent', mode: 'Verified Reference Dataset', responsibility: 'Matches density, yield strength, modulus, thermal limit, and chemical resistance.' },
  { id: 'sim', name: 'Engineering Simulation Agent', mode: 'Analytical Mechanics', responsibility: 'Computes bending stress, gear tooth stress, deflection, FoS, and conflict checks.' },
  { id: 'mfg', name: 'Manufacturing Planning Agent', mode: 'Deterministic DFM/DFA', responsibility: 'Validates build-envelope fit, tolerances, processes, and machine routing.' },
  { id: 'cost', name: 'Cost Optimization Agent', mode: 'Deterministic Model', responsibility: 'Computes unit/batch tiers, energy estimates, and trade-off variants.' },
  { id: 'qa', name: 'Quality Assurance Agent', mode: 'Deterministic Rules', responsibility: 'Produces inspection checkpoints and dimensional tolerance targets.' },
  { id: 'safety', name: 'Safety Validation Agent', mode: 'Mandatory Gate', responsibility: 'Enforces PPE, ventilation, thermal warnings, and engineering review notices.' },
  { id: 'report', name: 'Report Generation Agent', mode: 'Multi-Format Exporter', responsibility: 'Compiles JSON, Markdown, TXT, CSV, DXF, SVG, and starter G-code packages.' },
];
