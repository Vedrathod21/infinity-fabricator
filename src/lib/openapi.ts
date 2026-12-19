import { BRAND, VERSION } from './models.ts';

export function buildOpenApiSpec() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Infinity Fabricator API',
      version: VERSION,
      description:
        `${BRAND} — Natural-language to parametric CAD, analytical engineering simulation, material intelligence, cost planning, and multi-format manufacturing exports. Analytical estimates are not certified FEA results.`,
    },
    servers: [{ url: '/api/v1', description: 'Versioned REST API (also aliased at /api)' }],
    paths: {
      '/health': {
        get: {
          summary: 'Operational health check (uptime, memory, AI status, adapter states)',
          responses: { '200': { description: 'Service health payload' } },
        },
      },
      '/version': {
        get: {
          summary: 'Service metadata, AI status, external adapters, and multi-agent pipeline',
          responses: { '200': { description: 'Version and runtime capability summary' } },
        },
      },
      '/openapi.json': {
        get: {
          summary: 'OpenAPI 3.1.0 machine-readable specification',
          responses: { '200': { description: 'OpenAPI JSON document' } },
        },
      },
      '/demos': {
        get: {
          summary: 'List built-in sample product prompts',
          responses: { '200': { description: 'Array of demo prompt strings' } },
        },
      },
      '/templates': {
        get: {
          summary: 'List reusable parametric CAD engineering templates',
          responses: { '200': { description: 'Array of CadTemplate objects' } },
        },
      },
      '/teams': {
        get: {
          summary: 'List all 6 Master Design Teams structured across 5 core departments',
          responses: { '200': { description: 'Domain teams registry and role counts' } },
        },
      },
      '/analyze-requirements': {
        post: {
          summary: 'Extract dimensions, materials, load, environment, and clarification questions',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { type: 'object', properties: { idea: { type: 'string' } }, required: ['idea'] },
              },
            },
          },
          responses: { '200': { description: 'Requirement analysis result' } },
        },
      },
      '/fabricate': {
        post: {
          summary: 'Generate a fabrication package with the deterministic Parametric Core',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { idea: { type: 'string' }, name: { type: 'string' } },
                  required: ['idea'],
                },
              },
            },
          },
          responses: {
            '201': { description: 'Created FabricationResult package' },
            '400': { description: 'Invalid or empty idea input' },
            '429': { description: 'Rate limit exceeded' },
          },
        },
      },
      '/fabricate/ai': {
        post: {
          summary: 'Generate a fabrication package using server-side Gemini AI Interactions API',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { idea: { type: 'string' }, name: { type: 'string' } },
                  required: ['idea'],
                },
              },
            },
          },
          responses: {
            '201': { description: 'Created AI-assisted FabricationResult package' },
            '400': { description: 'Empty idea input' },
            '429': { description: 'Rate limit exceeded' },
            '503': { description: 'GEMINI_API_KEY not configured in runtime environment' },
          },
        },
      },
      '/materials': {
        get: {
          summary: 'List all reference and custom-registered materials with sources and uncertainty notes',
          responses: { '200': { description: 'Material database catalog' } },
        },
      },
      '/materials/recommend': {
        post: {
          summary: 'Score and rank top 5 materials against temperature, yield strength, cost, and environment',
          responses: { '200': { description: 'Ranked material recommendations' } },
        },
      },
      '/materials/custom': {
        post: {
          summary: 'Register a custom material profile in the current server session',
          responses: { '201': { description: 'Registered MaterialProfile' }, '400': { description: 'Missing material name' } },
        },
      },
      '/machines': {
        get: {
          summary: 'List configurable machine profiles (FDM, SLA, CNC, Laser)',
          responses: { '200': { description: 'Machine profile list' } },
        },
      },
      '/history': {
        get: {
          summary: 'Retrieve server-side fabrication history',
          responses: { '200': { description: 'Array of FabricationResult records' } },
        },
      },
      '/history/{id}': {
        delete: {
          summary: 'Delete a design from server history',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Deleted' }, '404': { description: 'Not found' } },
        },
      },
      '/results/{id}': {
        get: {
          summary: 'Retrieve a specific fabrication result',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'FabricationResult' }, '404': { description: 'Not found' } },
        },
      },
      '/results/{id}/analyze': {
        get: {
          summary: 'Run analytical structural/thermal evaluation, DFM/DFA checks, cost breakdown, machine fit, and optimization options',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'machine', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Analytical evaluation bundle' }, '404': { description: 'Not found' } },
        },
      },
      '/results/{id}/pareto': {
        get: {
          summary: 'Compute discrete multi-objective Pareto front (mass vs unit cost vs safety factor)',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'loadN', in: 'query', schema: { type: 'number' } },
          ],
          responses: { '200': { description: 'ParetoAnalysis candidates and frontier' }, '404': { description: 'Not found' } },
        },
      },
      '/results/{id}/pipeline': {
        get: {
          summary: 'Execute the 10-stage deterministic engineering pipeline with typed outputs and human-approval gate',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'machine', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'PipelineRunReport' }, '404': { description: 'Not found' } },
        },
      },
      '/results/{id}/scenarios': {
        get: {
          summary: 'Evaluate 5 analytical operating scenarios (Optimistic, Normal, Stress, Overload, Worst-Case) with mitigations',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'loadN', in: 'query', schema: { type: 'number' } },
            { name: 'tempC', in: 'query', schema: { type: 'number' } },
          ],
          responses: { '200': { description: 'ScenarioMatrixReport' }, '404': { description: 'Not found' } },
        },
      },
      '/results/{id}/knowledge-graph': {
        get: {
          summary: 'Build typed engineering traceability knowledge graph (JSON or ?format=mermaid)',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'machine', in: 'query', schema: { type: 'string' } },
            { name: 'format', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'EngineeringKnowledgeGraph or Mermaid text' }, '404': { description: 'Not found' } },
        },
      },
      '/results/{id}/audit': {
        get: {
          summary: 'Run 3-level deterministic audit (Technical, Professional, Master) with explicit unverified external solver gates',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'machine', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'ThreeLevelAuditReport' }, '404': { description: 'Not found' } },
        },
      },
      '/results/{id}/team': {
        get: {
          summary: 'Auto-match (or override via ?teamId=) the Master Design Team and 5 departments for a design',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'teamId', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'TeamMatchResult' }, '404': { description: 'Not found' } },
        },
      },
      '/results/{id}/optimize/{variant}': {
        post: {
          summary: 'Create a new optimized design revision (lightweight | cost_optimized | high_strength)',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'variant', in: 'path', required: true, schema: { type: 'string' } },
          ],
          responses: { '201': { description: 'Created optimized FabricationResult' }, '400': { description: 'Unknown variant' } },
        },
      },
      '/results/{id}/export/{format}': {
        get: {
          summary: 'Export a fabrication deliverable (json | md | txt | csv | xlsx | docx | dxf | svg | pdf | gcode | scad | cadquery | zip)',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'format', in: 'path', required: true, schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Downloadable deliverable file' }, '400': { description: 'Unsupported format' } },
        },
      },
      '/export/{format}': {
        post: {
          summary: 'Export a client-edited or imported FabricationResult directly (json | md | txt | csv | xlsx | docx | dxf | svg | pdf | gcode | scad | cadquery | zip)',
          parameters: [{ name: 'format', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Downloadable deliverable file' }, '400': { description: 'Invalid payload or format' } },
        },
      },
      '/refine': {
        post: {
          summary: 'Refine an existing design using natural-language deltas (dimensions, scale, wall thickness, material)',
          responses: {
            '201': { description: 'Refined FabricationResult revision and list of applied changes' },
            '400': { description: 'Invalid design payload or empty instruction' },
          },
        },
      },
      '/validate-gcode': {
        post: {
          summary: 'Run deterministic safety and machine-envelope checks on G-code preview text',
          responses: {
            '200': { description: 'GcodeValidationReport' },
            '400': { description: 'Empty G-code text' },
          },
        },
      },
    },
  };
}
