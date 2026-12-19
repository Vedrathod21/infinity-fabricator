import { DEFAULT_MACHINE_PROFILES, checkMachineFit } from './machines.ts';
import { getMaterialProfile } from './materialDatabase.ts';
import { runAnalyticalEvaluation } from './engineeringPhysics.ts';
import { runScenarioMatrix } from './scenarioEngine.ts';
import type { MaterialProfile } from './materialDatabase.ts';
import type { FabricationResult } from './models.ts';

export type KgNodeType =
  | 'project'
  | 'component'
  | 'material'
  | 'process'
  | 'machine'
  | 'analysis'
  | 'scenario'
  | 'deliverable'
  | 'gate';

export interface KnowledgeGraphNode {
  id: string;
  label: string;
  type: KgNodeType;
  meta?: string;
}

export interface KnowledgeGraphEdge {
  from: string;
  to: string;
  relation: string;
}

export interface EngineeringKnowledgeGraph {
  design_id: string;
  generated_at: string;
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  mermaid: string;
}

function mmdId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_]/g, '_');
}

function mmdLabel(raw: string): string {
  return raw.replace(/["\[\]{}<>|\r\n]/g, ' ').trim().slice(0, 48);
}

/**
 * Builds a deterministic, typed engineering knowledge graph connecting a
 * FabricationResult's components, materials, processes, machines, analyses,
 * scenarios, deliverables, and mandatory human QA gate.
 */
export function buildEngineeringKnowledgeGraph(
  result: FabricationResult,
  machineId = 'fdm_desktop_250',
  customMaterials: MaterialProfile[] = [],
): EngineeringKnowledgeGraph {
  const nodes: KnowledgeGraphNode[] = [];
  const edges: KnowledgeGraphEdge[] = [];
  const seen = new Set<string>();

  const addNode = (id: string, label: string, type: KgNodeType, meta?: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    nodes.push({ id, label, type, meta });
  };
  const addEdge = (from: string, to: string, relation: string) => {
    edges.push({ from, to, relation });
  };

  const machine =
    DEFAULT_MACHINE_PROFILES.find((m) => m.id === machineId) ?? DEFAULT_MACHINE_PROFILES[0];
  const evalRes = runAnalyticalEvaluation(result, { customMaterials });
  const fit = checkMachineFit(result.design.components, machine);
  const matrix = runScenarioMatrix(result, { customMaterials });

  const projId = `proj_${mmdId(result.design.design_id)}`;
  addNode(projId, result.design.title, 'project', `ID ${result.design.design_id}`);

  const machId = `mach_${mmdId(machine.id)}`;
  addNode(machId, machine.name, 'machine', fit.fits_all_parts ? 'Envelope OK' : 'Oversized part');

  result.design.components.forEach((comp, idx) => {
    const compId = `comp_${idx + 1}`;
    addNode(compId, comp.name, 'component', `Order ${comp.assembly_order} · Qty ${comp.quantity}`);
    addEdge(projId, compId, 'contains');

    const profile = getMaterialProfile(comp.material, customMaterials);
    const matId = `mat_${mmdId(profile.id)}`;
    addNode(matId, profile.name, 'material', `${profile.yield_strength_mpa} MPa yield`);
    addEdge(compId, matId, 'uses_material');

    const procId = `proc_${mmdId(comp.process)}`;
    addNode(procId, comp.process, 'process');
    addEdge(compId, procId, 'made_by');
    addEdge(procId, machId, 'routed_to');
  });

  const anaStructId = 'ana_structural';
  addNode(anaStructId, `Analytical Mechanics (FoS ${evalRes.factor_of_safety.toFixed(2)}x)`, 'analysis', 'Not certified FEA');
  addEdge(projId, anaStructId, 'evaluated_by');

  const scenWorst = matrix.scenarios[matrix.scenarios.length - 1];
  const scenId = 'scen_envelope';
  addNode(scenId, `5-Scenario Envelope (Worst: ${scenWorst.status})`, 'scenario', `Load up to ${scenWorst.applied_load_n} N`);
  addEdge(anaStructId, scenId, 'sweeps');

  const delivId = 'deliv_bundle';
  addNode(delivId, 'Engineering Bundle (.zip)', 'deliverable', 'PDF / DOCX / XLSX / DXF / SVG / SCAD / CadQuery');
  addEdge(projId, delivId, 'exports');

  const gateId = 'gate_human_qa';
  addNode(gateId, 'Human Engineering QA Gate', 'gate', 'Mandatory before physical fabrication');
  addEdge(scenId, gateId, 'requires');
  addEdge(machId, gateId, 'checked_by');
  addEdge(gateId, delivId, 'releases_for_review');

  const mermaidLines = ['flowchart LR'];
  for (const n of nodes) {
    const id = mmdId(n.id);
    const lbl = mmdLabel(n.label);
    if (n.type === 'gate') mermaidLines.push(`  ${id}{{"${lbl}"}}`);
    else if (n.type === 'project') mermaidLines.push(`  ${id}[["${lbl}"]]`);
    else mermaidLines.push(`  ${id}["${lbl}"]`);
  }
  for (const e of edges) {
    mermaidLines.push(`  ${mmdId(e.from)} -->|${mmdLabel(e.relation)}| ${mmdId(e.to)}`);
  }

  return {
    design_id: result.design.design_id,
    generated_at: new Date().toISOString(),
    nodes,
    edges,
    mermaid: mermaidLines.join('\n'),
  };
}
