import express from 'express';
import { FabricatorEngine } from '../lib/core.ts';
import { DEMO_IDEAS } from '../lib/demos.ts';
import {
  exportCsvBom,
  exportDxfDrawing,
  exportGcode,
  exportJson,
  exportManufacturingSummary,
  exportMarkdown,
  exportSvgDrawing,
} from '../lib/exporters.ts';
import { exportPdfReport } from '../lib/pdfExporter.ts';
import { exportXlsxWorkbook } from '../lib/xlsxExporter.ts';
import { exportDocxReport } from '../lib/docxExporter.ts';
import { exportCadQueryScript, exportOpenScadScript } from '../lib/cadScriptExporter.ts';
import { exportEngineeringBundleZip } from '../lib/bundleExporter.ts';
import { runScenarioMatrix } from '../lib/scenarioEngine.ts';
import { buildEngineeringKnowledgeGraph } from '../lib/knowledgeGraph.ts';
import { runThreeLevelAudit } from '../lib/auditEngine.ts';
import { validateGcode } from '../lib/gcodeValidator.ts';
import { refineDesign } from '../lib/refinement.ts';
import { buildOpenApiSpec } from '../lib/openapi.ts';
import { fabricateWithGemini } from '../lib/gemini.ts';
import {
  MATERIAL_DATABASE,
  recommendMaterials,
} from '../lib/materialDatabase.ts';
import type { MaterialProfile } from '../lib/materialDatabase.ts';
import { DEFAULT_MACHINE_PROFILES, checkMachineFit } from '../lib/machines.ts';
import { runAnalyticalEvaluation, calculateCostBreakdown } from '../lib/engineeringPhysics.ts';
import { computeMassProperties } from '../lib/massProperties.ts';
import { computeParetoFront } from '../lib/paretoOptimizer.ts';
import { runEngineeringPipeline } from '../lib/agentOrchestrator.ts';
import { CAD_TEMPLATES } from '../lib/cadTemplates.ts';
import {
  MASTER_DOMAIN_TEAMS,
  getTotalUniqueRoleCount,
  matchTeamForIdea,
} from '../lib/domainTeams.ts';
import { generateOptimizationAlternatives, applyOptimizationVariant } from '../lib/optimizer.ts';
import { analyzeRequirements } from '../lib/requirements.ts';
import { EXTERNAL_INTEGRATIONS, MULTI_AGENT_PIPELINE } from '../lib/integrations.ts';
import { BRAND, TAGLINE, VERSION } from '../lib/models.ts';
import type { FabricationResult } from '../lib/models.ts';

const MAX_HISTORY_ITEMS = 100;
const MAX_CUSTOM_MATERIALS = 50;

function safeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
}

function sendExport(res: express.Response, format: string, found: FabricationResult): boolean {
  const designId = safeId(found.design.design_id) || 'design';

  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_result.json"`);
    res.send(exportJson(found));
    return true;
  }
  if (format === 'md' || format === 'markdown') {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_report.md"`);
    res.send(exportMarkdown(found));
    return true;
  }
  if (format === 'txt' || format === 'mfg') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_manufacturing.txt"`);
    res.send(exportManufacturingSummary(found));
    return true;
  }
  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_bom.csv"`);
    res.send(exportCsvBom(found));
    return true;
  }
  if (format === 'dxf') {
    res.setHeader('Content-Type', 'application/dxf; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_drawing.dxf"`);
    res.send(exportDxfDrawing(found));
    return true;
  }
  if (format === 'svg') {
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_blueprint.svg"`);
    res.send(exportSvgDrawing(found));
    return true;
  }
  if (format === 'pdf') {
    const pdfBytes = exportPdfReport(found);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_report.pdf"`);
    res.send(Buffer.from(pdfBytes));
    return true;
  }
  if (format === 'xlsx') {
    const xlsxBytes = exportXlsxWorkbook(found);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_workbook.xlsx"`);
    res.send(Buffer.from(xlsxBytes));
    return true;
  }
  if (format === 'docx') {
    const docxBytes = exportDocxReport(found);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_report.docx"`);
    res.send(Buffer.from(docxBytes));
    return true;
  }
  if (format === 'gcode') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_toolpath.gcode"`);
    res.send(exportGcode(found));
    return true;
  }
  if (format === 'scad' || format === 'openscad') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_parametric.scad"`);
    res.send(exportOpenScadScript(found));
    return true;
  }
  if (format === 'cadquery' || format === 'py') {
    res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_cadquery.py"`);
    res.send(exportCadQueryScript(found));
    return true;
  }
  if (format === 'zip' || format === 'bundle') {
    const zipBytes = exportEngineeringBundleZip(found);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${designId}_engineering_bundle.zip"`);
    res.send(Buffer.from(zipBytes));
    return true;
  }
  return false;
}

function isValidFabricationResult(payload: unknown): payload is FabricationResult {
  if (!payload || typeof payload !== 'object') return false;
  const r = payload as Partial<FabricationResult>;
  if (
    typeof r.design?.design_id !== 'string' ||
    typeof r.design?.title !== 'string' ||
    !r.design.overall_dimensions_mm ||
    typeof r.design.overall_dimensions_mm !== 'object' ||
    !Array.isArray(r.design?.components) ||
    r.design.components.length === 0 ||
    r.design.components.length > 40 ||
    !r.simulation ||
    typeof r.simulation !== 'object' ||
    !Array.isArray(r.plan?.materials) ||
    !Array.isArray(r.plan?.process_sequence) ||
    !Array.isArray(r.plan?.robotic_instructions) ||
    !Array.isArray(r.plan?.safety_notes) ||
    !Array.isArray(r.plan?.quality_checks)
  ) {
    return false;
  }
  return r.design.components.every(
    (c) =>
      Boolean(c) &&
      typeof c === 'object' &&
      typeof c.name === 'string' &&
      c.dimensions_mm !== null &&
      typeof c.dimensions_mm === 'object' &&
      !Array.isArray(c.dimensions_mm),
  );
}

/**
 * Creates the Express API application usable both in standalone Node/Vite
 * (`server.ts`) and as a Vercel Serverless Function (`api/index.ts`).
 */
export function createApiApp(): express.Express {
  const engine = new FabricatorEngine(BRAND);
  const customMaterials: MaterialProfile[] = [];

  function pushHistory(result: FabricationResult) {
    engine.history.unshift(result);
    if (engine.history.length > MAX_HISTORY_ITEMS) {
      engine.history.length = MAX_HISTORY_ITEMS;
    }
  }

  // Seed initial demo designs
  for (const idea of [...DEMO_IDEAS].reverse()) {
    engine.fabricate(idea);
  }

  // Lightweight per-IP sliding-window rate limiter
  const rateBuckets = new Map<string, number[]>();
  function checkRateLimit(
    req: express.Request,
    res: express.Response,
    maxPerMin = 40,
    scope = 'default',
  ): boolean {
    const key = `${scope}:${req.ip || 'local'}`;
    const now = Date.now();
    const windowStart = now - 60_000;
    if (rateBuckets.size > 500) {
      for (const [k, stamps] of rateBuckets) {
        const alive = stamps.filter((t) => t > windowStart);
        if (alive.length === 0) rateBuckets.delete(k);
        else rateBuckets.set(k, alive);
      }
    }
    const recent = (rateBuckets.get(key) ?? []).filter((t) => t > windowStart);
    if (recent.length >= maxPerMin) {
      res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment and try again.' });
      return false;
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    return true;
  }

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Security headers (preserve iframe embedding inside preview environments)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Structured request logger for API routes (never logs request bodies or secrets)
  app.use((req, res, next) => {
    if (!req.path.startsWith('/api')) {
      next();
      return;
    }
    const started = Date.now();
    res.on('finish', () => {
      const durationMs = Date.now() - started;
      if (process.env.NODE_ENV !== 'test') {
        console.log(
          JSON.stringify({
            type: 'api_request',
            method: req.method,
            path: req.path,
            status: res.statusCode,
            duration_ms: durationMs,
          }),
        );
      }
    });
    next();
  });

  const api = express.Router();

  api.get('/health', (_req, res) => {
    const mem = process.memoryUsage();
    res.json({
      status: 'ok',
      version: VERSION,
      runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
      uptime_s: Math.round(process.uptime()),
      memory_rss_mb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
      ai_configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      history_count: engine.history.length,
      integrations: EXTERNAL_INTEGRATIONS.map((i) => ({ id: i.id, status: i.status })),
    });
  });

  api.get('/version', (_req, res) => {
    res.json({
      name: 'Infinity Fabricator',
      brand: BRAND,
      tagline: TAGLINE,
      version: VERSION,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      integrations: EXTERNAL_INTEGRATIONS,
      agents: MULTI_AGENT_PIPELINE,
    });
  });

  api.get('/openapi.json', (_req, res) => {
    res.json(buildOpenApiSpec());
  });

  api.get('/demos', (_req, res) => {
    res.json({ demos: DEMO_IDEAS });
  });

  api.get('/templates', (_req, res) => {
    res.json({ templates: CAD_TEMPLATES });
  });

  api.get('/teams', (_req, res) => {
    res.json({
      team_count: MASTER_DOMAIN_TEAMS.length,
      total_role_slots: getTotalUniqueRoleCount(),
      teams: MASTER_DOMAIN_TEAMS,
    });
  });

  api.get('/materials', (_req, res) => {
    res.json({ materials: [...customMaterials, ...MATERIAL_DATABASE] });
  });

  api.post('/materials/recommend', (req, res) => {
    if (!checkRateLimit(req, res, 60, 'recommend')) return;
    const body = req.body ?? {};
    const recs = recommendMaterials({
      maxTempC: typeof body.maxTempC === 'number' && Number.isFinite(body.maxTempC) ? body.maxTempC : undefined,
      minYieldMpa: typeof body.minYieldMpa === 'number' && Number.isFinite(body.minYieldMpa) ? body.minYieldMpa : undefined,
      maxCostPerKg: typeof body.maxCostPerKg === 'number' && Number.isFinite(body.maxCostPerKg) ? body.maxCostPerKg : undefined,
      outdoor: Boolean(body.outdoor),
      chemicalExposure: Boolean(body.chemicalExposure),
      preferLightweight: Boolean(body.preferLightweight),
      customMaterials,
    });
    res.json({ recommendations: recs });
  });

  api.post('/materials/custom', (req, res) => {
    if (!checkRateLimit(req, res, 25, 'custom_material')) return;
    const b = req.body ?? {};
    const name = typeof b.name === 'string' ? b.name.trim().slice(0, 60) : '';
    if (!name) {
      res.status(400).json({ error: 'Material name is required.' });
      return;
    }
    const num = (v: unknown, fallback: number, min: number, max: number) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
    };
    const profile: MaterialProfile = {
      id: name,
      name,
      category: 'custom',
      density_g_cm3: num(b.density_g_cm3, 1.2, 0.1, 25),
      tensile_strength_mpa: num(b.tensile_strength_mpa, 55, 1, 3000),
      yield_strength_mpa: num(b.yield_strength_mpa, 45, 1, 2500),
      elastic_modulus_gpa: num(b.elastic_modulus_gpa, 3.0, 0.01, 500),
      thermal_conductivity_w_mk: num(b.thermal_conductivity_w_mk, 0.25, 0.01, 500),
      melting_or_tg_temp_c: num(b.melting_or_tg_temp_c, 120, 20, 3500),
      max_operating_temp_c: num(b.max_operating_temp_c, 85, -50, 2000),
      chemical_resistance: ['low', 'moderate', 'high', 'excellent'].includes(b.chemical_resistance)
        ? b.chemical_resistance
        : 'moderate',
      cost_per_kg_usd: num(b.cost_per_kg_usd, 45, 1, 5000),
      compatible_processes: [...DEFAULT_MACHINE_PROFILES.slice(0, 3).map((m) => m.process)],
      summary: typeof b.summary === 'string' ? b.summary.slice(0, 180) : 'User-registered custom material.',
      data_source: 'User-entered datasheet',
      uncertainty_note: 'Verify properties with physical test coupons prior to structural use.',
      is_custom: true,
    };
    customMaterials.unshift(profile);
    if (customMaterials.length > MAX_CUSTOM_MATERIALS) {
      customMaterials.length = MAX_CUSTOM_MATERIALS;
    }
    res.status(201).json({ material: profile });
  });

  api.get('/machines', (_req, res) => {
    res.json({ machines: DEFAULT_MACHINE_PROFILES });
  });

  api.post('/analyze-requirements', (req, res) => {
    const idea = typeof req.body?.idea === 'string' ? req.body.idea.slice(0, 2000) : '';
    res.json(analyzeRequirements(idea));
  });

  api.get('/history', (_req, res) => {
    res.json({ history: engine.history });
  });

  api.get('/results/:id', (req, res) => {
    const id = safeId(req.params.id);
    const found = engine.history.find(
      (item) => item.design.design_id === id || item.result_id === id,
    );
    if (!found) {
      res.status(404).json({ error: 'Fabrication result not found' });
      return;
    }
    res.json(found);
  });

  api.get('/results/:id/analyze', (req, res) => {
    const id = safeId(req.params.id);
    const found = engine.history.find(
      (item) => item.design.design_id === id || item.result_id === id,
    );
    if (!found) {
      res.status(404).json({ error: 'Fabrication result not found' });
      return;
    }
    const machineId = typeof req.query.machine === 'string' ? req.query.machine : 'fdm_desktop_250';
    const machine = DEFAULT_MACHINE_PROFILES.find((m) => m.id === machineId) ?? DEFAULT_MACHINE_PROFILES[0];
    res.json({
      analytical: runAnalyticalEvaluation(found, { customMaterials }),
      mass_properties: computeMassProperties(found, customMaterials),
      cost: calculateCostBreakdown(found, machine.hourly_rate_usd),
      fit: checkMachineFit(found.design.components, machine),
      optimizations: generateOptimizationAlternatives(found),
    });
  });

  api.get('/results/:id/pareto', (req, res) => {
    const id = safeId(req.params.id);
    const found = engine.history.find(
      (item) => item.design.design_id === id || item.result_id === id,
    );
    if (!found) {
      res.status(404).json({ error: 'Fabrication result not found' });
      return;
    }
    const loadParam = Number(req.query.loadN);
    const appliedLoadN = Number.isFinite(loadParam) && loadParam > 0 ? Math.min(2000, loadParam) : undefined;
    res.json(computeParetoFront(found, appliedLoadN));
  });

  api.get('/results/:id/pipeline', (req, res) => {
    const id = safeId(req.params.id);
    const found = engine.history.find(
      (item) => item.design.design_id === id || item.result_id === id,
    );
    if (!found) {
      res.status(404).json({ error: 'Fabrication result not found' });
      return;
    }
    const machineId = typeof req.query.machine === 'string' ? req.query.machine : 'fdm_desktop_250';
    res.json(runEngineeringPipeline(found, machineId, customMaterials));
  });

  api.get('/results/:id/scenarios', (req, res) => {
    const id = safeId(req.params.id);
    const found = engine.history.find(
      (item) => item.design.design_id === id || item.result_id === id,
    );
    if (!found) {
      res.status(404).json({ error: 'Fabrication result not found' });
      return;
    }
    const loadParam = Number(req.query.loadN);
    const tempParam = Number(req.query.tempC);
    const nominalLoadN = Number.isFinite(loadParam) && loadParam > 0 ? Math.min(2000, loadParam) : undefined;
    const nominalTempC = Number.isFinite(tempParam) ? Math.max(-40, Math.min(200, tempParam)) : undefined;
    res.json(runScenarioMatrix(found, { nominalLoadN, nominalTempC, customMaterials }));
  });

  api.get('/results/:id/knowledge-graph', (req, res) => {
    const id = safeId(req.params.id);
    const found = engine.history.find(
      (item) => item.design.design_id === id || item.result_id === id,
    );
    if (!found) {
      res.status(404).json({ error: 'Fabrication result not found' });
      return;
    }
    const machineId = typeof req.query.machine === 'string' ? req.query.machine : 'fdm_desktop_250';
    const kg = buildEngineeringKnowledgeGraph(found, machineId, customMaterials);
    if (req.query.format === 'mermaid') {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${id}_knowledge_graph.mmd"`);
      res.send(kg.mermaid);
      return;
    }
    res.json(kg);
  });

  api.get('/results/:id/audit', (req, res) => {
    const id = safeId(req.params.id);
    const found = engine.history.find(
      (item) => item.design.design_id === id || item.result_id === id,
    );
    if (!found) {
      res.status(404).json({ error: 'Fabrication result not found' });
      return;
    }
    const machineId = typeof req.query.machine === 'string' ? req.query.machine : 'fdm_desktop_250';
    res.json(runThreeLevelAudit(found, machineId, customMaterials));
  });

  api.get('/results/:id/team', (req, res) => {
    const id = safeId(req.params.id);
    const found = engine.history.find(
      (item) => item.design.design_id === id || item.result_id === id,
    );
    if (!found) {
      res.status(404).json({ error: 'Fabrication result not found' });
      return;
    }
    const explicit =
      typeof req.query.teamId === 'string'
        ? MASTER_DOMAIN_TEAMS.find((t) => t.id === req.query.teamId)
        : undefined;
    if (explicit) {
      res.json({
        team: explicit,
        score: 100,
        matchedKeywords: [],
        rationale: 'Explicitly selected by caller.',
      });
      return;
    }
    res.json(matchTeamForIdea(`${found.idea} ${found.design.title}`));
  });

  api.post('/results/:id/optimize/:variant', (req, res) => {
    if (!checkRateLimit(req, res, 30, 'optimize')) return;
    const id = safeId(req.params.id);
    const found = engine.history.find(
      (item) => item.design.design_id === id || item.result_id === id,
    );
    if (!found) {
      res.status(404).json({ error: 'Fabrication result not found' });
      return;
    }
    const alternatives = generateOptimizationAlternatives(found);
    const chosen = alternatives.find((a) => a.id === req.params.variant);
    if (!chosen) {
      res.status(400).json({ error: 'Unknown optimization variant.' });
      return;
    }
    const optimized = applyOptimizationVariant(found, chosen);
    pushHistory(optimized);
    res.status(201).json(optimized);
  });

  api.post('/fabricate', (req, res) => {
    if (!checkRateLimit(req, res, 40, 'fabricate')) return;
    const idea = typeof req.body?.idea === 'string' ? req.body.idea.slice(0, 2000) : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.slice(0, 80) : undefined;

    try {
      const result = engine.fabricate(idea, name);
      if (engine.history.length > MAX_HISTORY_ITEMS) {
        engine.history.length = MAX_HISTORY_ITEMS;
      }
      res.status(201).json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid idea input';
      res.status(400).json({ error: message });
    }
  });

  api.post('/fabricate/ai', async (req, res) => {
    if (!checkRateLimit(req, res, 15, 'ai')) return;
    const idea = typeof req.body?.idea === 'string' ? req.body.idea.trim().slice(0, 2000) : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.slice(0, 80) : undefined;

    if (!idea) {
      res.status(400).json({ error: 'Idea cannot be empty' });
      return;
    }

    try {
      const result = await fabricateWithGemini(idea, name);
      pushHistory(result);
      res.status(201).json(result);
    } catch (err) {
      const status = (err as Error & { statusCode?: number }).statusCode ?? 502;
      const message =
        err instanceof Error
          ? err.message
          : 'AI fabrication request failed. Please check GEMINI_API_KEY in environment settings.';
      res.status(status).json({ error: message });
    }
  });

  api.get('/results/:id/export/:format', (req, res) => {
    if (!checkRateLimit(req, res, 40, 'export')) return;
    const id = safeId(req.params.id);
    const format = String(req.params.format).toLowerCase();
    const found = engine.history.find(
      (item) => item.design.design_id === id || item.result_id === id,
    );
    if (!found) {
      res.status(404).json({ error: 'Fabrication result not found' });
      return;
    }
    if (!sendExport(res, format, found)) {
      res.status(400).json({ error: 'Unsupported export format.' });
    }
  });

  api.post('/export/:format', (req, res) => {
    if (!checkRateLimit(req, res, 40, 'export')) return;
    const format = String(req.params.format).toLowerCase();
    if (!isValidFabricationResult(req.body)) {
      res.status(400).json({ error: 'Valid fabrication package payload is required.' });
      return;
    }
    if (!sendExport(res, format, req.body)) {
      res.status(400).json({ error: 'Unsupported export format.' });
    }
  });

  api.post('/refine', (req, res) => {
    if (!checkRateLimit(req, res, 40, 'refine')) return;
    const { result, instruction } = req.body ?? {};
    if (!isValidFabricationResult(result) || typeof instruction !== 'string' || !instruction.trim()) {
      res.status(400).json({ error: 'A valid design and refinement instruction are required.' });
      return;
    }
    try {
      const refined = refineDesign(result, instruction.slice(0, 600));
      pushHistory(refined.result);
      res.status(201).json(refined);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to refine design.' });
    }
  });

  api.post('/validate-gcode', (req, res) => {
    if (!checkRateLimit(req, res, 40, 'gcode')) return;
    const gcode = typeof req.body?.gcode === 'string' ? req.body.gcode.slice(0, 200_000) : '';
    if (!gcode.trim()) {
      res.status(400).json({ error: 'G-code text is required.' });
      return;
    }
    const machineId = typeof req.body?.machineId === 'string' ? req.body.machineId : undefined;
    const machine = machineId
      ? DEFAULT_MACHINE_PROFILES.find((m) => m.id === machineId)
      : undefined;
    res.json(validateGcode(gcode, machine));
  });

  api.delete('/history/:id', (req, res) => {
    if (!checkRateLimit(req, res, 40, 'delete')) return;
    const id = safeId(req.params.id);
    const idx = engine.history.findIndex(
      (item) => item.design.design_id === id || item.result_id === id,
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Fabrication result not found' });
      return;
    }
    engine.history.splice(idx, 1);
    res.json({ ok: true });
  });

  api.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Mount both versioned /api/v1 and backward-compatible /api
  app.use('/api/v1', api);
  app.use('/api', api);

  // Clean JSON error handler (no HTML stack traces)
  app.use((err: Error & { status?: number; type?: string }, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({ error: 'Request payload exceeds the 2 MB limit.' });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if (req.path.startsWith('/api')) {
      console.error('API error:', err?.message ?? 'Unknown error');
      res.status(500).json({ error: 'Internal server error.' });
      return;
    }
    next(err);
  });

  return app;
}
