import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { DEFAULT_MACHINE_PROFILES, checkMachineFit } from '../lib/machines.ts';
import { calculateCostBreakdown } from '../lib/engineeringPhysics.ts';
import { validateGcode } from '../lib/gcodeValidator.ts';
import { runEngineeringPipeline } from '../lib/agentOrchestrator.ts';
import { runThreeLevelAudit } from '../lib/auditEngine.ts';
import { buildEngineeringKnowledgeGraph } from '../lib/knowledgeGraph.ts';
import { EXTERNAL_INTEGRATIONS } from '../lib/integrations.ts';
import TeamsDirectory from './TeamsDirectory.tsx';
import type { MaterialProfile } from '../lib/materialDatabase.ts';
import type { FabricationResult } from '../lib/models.ts';

export type ExportFormat = 'json' | 'md' | 'txt' | 'gcode' | 'csv' | 'xlsx' | 'docx' | 'dxf' | 'svg' | 'pdf' | 'scad' | 'cadquery' | 'zip';

interface ManufacturingViewProps {
  result: FabricationResult;
  customMaterials?: MaterialProfile[];
  aiConfigured: boolean;
  onExport: (result: FabricationResult, format: ExportFormat) => void;
  onLaunchStarter?: (idea: string) => void;
}

export default function ManufacturingView({ result, customMaterials = [], aiConfigured, onExport, onLaunchStarter }: ManufacturingViewProps) {
  const { design, plan } = result;
  const designId = design.design_id;
  const [machineId, setMachineId] = useState(DEFAULT_MACHINE_PROFILES[0].id);

  const machine = useMemo(
    () => DEFAULT_MACHINE_PROFILES.find((m) => m.id === machineId) ?? DEFAULT_MACHINE_PROFILES[0],
    [machineId],
  );
  const fit = useMemo(() => checkMachineFit(design.components, machine), [design.components, machine]);
  const cost = useMemo(
    () => calculateCostBreakdown(result, machine.hourly_rate_usd),
    [result, machine.hourly_rate_usd],
  );
  const gcodeCheck = useMemo(
    () => validateGcode(plan.gcode_preview ?? '', machine),
    [plan.gcode_preview, machine],
  );
  const pipeline = useMemo(
    () => runEngineeringPipeline(result, machine.id, customMaterials),
    [result, machine.id, customMaterials],
  );
  const audit = useMemo(
    () => runThreeLevelAudit(result, machine.id, customMaterials),
    [result, machine.id, customMaterials],
  );
  const kg = useMemo(
    () => buildEngineeringKnowledgeGraph(result, machine.id, customMaterials),
    [result, machine.id, customMaterials],
  );

  function downloadMermaid() {
    const blob = new Blob([kg.mermaid], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${designId}_knowledge_graph.mmd`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="space-y-8">
      {/* Header + Export Center */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#252F3D] pb-5">
        <div>
          <p className="text-xs tracking-[0.2em] text-[#AAB7C8]" style={{ fontFamily: 'var(--cd-label)' }}>
            03 · The Empire &amp; 07 · The Connection
          </p>
          <h2
            className="mt-1 text-3xl font-semibold text-[#F4F3EF]"
            style={{ fontFamily: 'var(--cd-heading)' }}
          >
            Manufacturing Planner & Export Center
          </h2>
          <p className="mt-1 text-sm text-[#929CAB] tabular-nums">
            {design.title} · {plan.estimated_total_time_hours.toFixed(1)} h · {cost.energy_kwh_est} kWh est.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onExport(result, 'zip')}
            className="inline-flex items-center gap-1.5 rounded-[12px] bg-[#C8A96B] px-3.5 py-2 text-xs font-semibold text-[#030509] transition hover:bg-[#d8bc82] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--cd-nav)' }}
          >
            <Download className="h-3.5 w-3.5" />
            Full Bundle (.zip)
          </button>
          <button
            type="button"
            onClick={() => onExport(result, 'pdf')}
            className="cd-btn-metallic inline-flex items-center gap-1.5 rounded-[12px] px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            PDF Report
          </button>
          <button
            type="button"
            onClick={() => onExport(result, 'dxf')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-2 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            DXF
          </button>
          <button
            type="button"
            onClick={() => onExport(result, 'svg')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-2 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            SVG Drawing
          </button>
          <button
            type="button"
            onClick={() => onExport(result, 'csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-2 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            CSV BOM
          </button>
          <button
            type="button"
            onClick={() => onExport(result, 'xlsx')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-2 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            Excel XLSX
          </button>
          <button
            type="button"
            onClick={() => onExport(result, 'docx')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-2 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            DOCX
          </button>
          <button
            type="button"
            onClick={() => onExport(result, 'gcode')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-2 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            G-Code
          </button>
          <button
            type="button"
            onClick={() => onExport(result, 'md')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-2 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            Markdown
          </button>
          <button
            type="button"
            onClick={() => onExport(result, 'scad')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-2 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            OpenSCAD
          </button>
          <button
            type="button"
            onClick={() => onExport(result, 'cadquery')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-2 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            CadQuery (.py)
          </button>
          <button
            type="button"
            onClick={() => onExport(result, 'json')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-2 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            JSON
          </button>
        </div>
      </div>

      {/* Machine Profile & DFM Fit Check */}
      <section className="cd-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#f1f4fa]">Machine Profile & Envelope Check</h3>
            <p className="mt-1 text-xs text-[#8fa0bc]">
              {machine.notes} Tolerance ±{machine.tolerance_mm} mm · Min wall {machine.min_wall_mm} mm · ${machine.hourly_rate_usd}/hr
            </p>
          </div>
          <select
            aria-label="Select target machine profile"
            value={machineId}
            onChange={(e) => setMachineId(e.target.value)}
            className="rounded-lg border border-[#263657] bg-[#070b14] px-3 py-2 text-xs text-[#f1f4fa] focus:border-[#C8A96B] focus:outline-none"
          >
            {DEFAULT_MACHINE_PROFILES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.build_volume_mm.x}×{m.build_volume_mm.y}×{m.build_volume_mm.z} mm)
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#1c2840] pt-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-[#8394b0]">Envelope Fit</p>
            <p className={`mt-1 font-medium ${fit.fits_all_parts ? 'text-[#C8A96B]' : 'text-red-300'}`}>
              {fit.fits_all_parts ? 'All parts fit build volume' : `${fit.oversized_parts.length} part(s) oversized`}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#8394b0]">Process Compatibility</p>
            <p className={`mt-1 font-medium ${fit.process_mismatch_parts.length === 0 ? 'text-[#f1f4fa]' : 'text-[#e8c68a]'}`}>
              {fit.process_mismatch_parts.length === 0
                ? 'Process matched'
                : `${fit.process_mismatch_parts.length} process mismatch(es)`}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#8394b0]">Minimum Wall Check</p>
            <p className={`mt-1 font-medium ${fit.wall_warnings.length === 0 ? 'text-[#f1f4fa]' : 'text-[#e8c68a]'}`}>
              {fit.wall_warnings.length === 0
                ? 'Walls meet threshold'
                : `${fit.wall_warnings.length} thin wall warning(s)`}
            </p>
          </div>
        </div>
      </section>

      {/* Cost Breakdown & Batch Tiers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="cd-card p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Unit Cost Breakdown</h3>
          <dl className="mt-4 space-y-2.5 text-sm tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
            <div className="flex justify-between">
              <dt className="text-[#98a8c2]" style={{ fontFamily: 'var(--font-sans)' }}>Raw Material</dt>
              <dd>${cost.material_cost_usd.toFixed(2)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#98a8c2]" style={{ fontFamily: 'var(--font-sans)' }}>Machine Time ({machine.hourly_rate_usd}/hr)</dt>
              <dd>${cost.machine_time_usd.toFixed(2)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#98a8c2]" style={{ fontFamily: 'var(--font-sans)' }}>Post-Processing & Assembly</dt>
              <dd>${cost.post_processing_usd.toFixed(2)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#98a8c2]" style={{ fontFamily: 'var(--font-sans)' }}>Overhead & Consumables</dt>
              <dd>${cost.overhead_usd.toFixed(2)}</dd>
            </div>
            <div className="flex justify-between border-t border-[#1c2840] pt-3 text-base font-semibold text-[#C8A96B]">
              <dt style={{ fontFamily: 'var(--font-sans)' }}>Estimated Unit Cost</dt>
              <dd>${cost.unit_total_usd.toFixed(2)}</dd>
            </div>
          </dl>
        </section>

        <section className="cd-card p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Batch Production Estimate</h3>
          <table className="mt-4 w-full text-left text-sm tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
            <thead className="border-b border-[#1c2840] text-xs text-[#8394b0]" style={{ fontFamily: 'var(--font-sans)' }}>
              <tr>
                <th className="py-2 font-medium">Quantity</th>
                <th className="py-2 font-medium text-right">Discount</th>
                <th className="py-2 font-medium text-right">Unit</th>
                <th className="py-2 font-medium text-right">Batch Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#162034]">
              {cost.batch_tiers.map((tier) => (
                <tr key={tier.qty}>
                  <td className="py-2.5 text-[#f1f4fa]">{tier.qty} units</td>
                  <td className="py-2.5 text-right text-[#8bb8ee]">{tier.discount_pct}%</td>
                  <td className="py-2.5 text-right">${tier.unit_usd.toFixed(2)}</td>
                  <td className="py-2.5 text-right text-[#C8A96B]">${tier.total_usd.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      {/* Process Sequence & Robotic Instructions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="cd-card p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Process Sequence</h3>
          <ol className="mt-4 space-y-2 text-sm text-[#b7c5dc]">
            {plan.process_sequence.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </section>

        <section className="cd-card p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Robotic Workcell Instructions</h3>
          <ol className="mt-4 space-y-2 text-sm text-[#b7c5dc]">
            {plan.robotic_instructions.map((inst, idx) => (
              <li key={inst} className="flex gap-3">
                <span className="text-xs text-[#C8A96B] tabular-nums pt-0.5 shrink-0" style={{ fontFamily: 'var(--font-mono)' }}>
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{inst}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* G-Code Preview + Safety */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="cd-card p-6 lg:col-span-5">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Safety & Quality Gates</h3>
          <ul className="mt-3 space-y-1.5 text-sm text-[#b7c5dc]">
            {plan.safety_notes.map((s) => <li key={s}>• {s}</li>)}
          </ul>
          <ul className="mt-4 space-y-1.5 border-t border-[#1c2840] pt-4 text-sm text-[#98a8c2]">
            {plan.quality_checks.map((q) => <li key={q}>• {q}</li>)}
          </ul>
        </div>
        <div className="rounded-xl border border-[#1f2c48] bg-[#070b14] p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-[#f1f4fa]">Starter G-Code Preview</h3>
            <span className="text-xs text-[#8394b0]" style={{ fontFamily: 'var(--font-mono)' }}>
              {designId}_toolpath.gcode
            </span>
          </div>
          <pre
            className="mt-3 max-h-[260px] overflow-auto rounded-lg bg-[#05080f] p-4 text-xs leading-6 text-[#b7c5dc]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {plan.gcode_preview ?? '; No toolpath preview generated.'}
          </pre>
          <div className="mt-3 border-t border-[#1c2840] pt-3 text-xs space-y-1">
            <p className={gcodeCheck.safe_to_preview ? 'text-[#C8A96B]' : 'text-red-300'}>
              {gcodeCheck.safe_to_preview
                ? `Safety check passed for preview (${gcodeCheck.line_count} lines · G21=${gcodeCheck.has_mm_units ? 'yes' : 'no'} · G90=${gcodeCheck.has_absolute_mode ? 'yes' : 'no'} · G28=${gcodeCheck.has_homing ? 'yes' : 'no'})`
                : `Safety check flagged ${gcodeCheck.errors.length} error(s)`}
            </p>
            {gcodeCheck.errors.map((e) => (
              <p key={e} className="text-red-300">• {e}</p>
            ))}
            <p className="text-[#8394b0]">{gcodeCheck.warnings[gcodeCheck.warnings.length - 1]}</p>
          </div>
        </div>
      </section>

      {/* External Solver / CAD / Slicer Adapters & Multi-Agent Architecture */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="cd-card p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">External Tool Adapters</h3>
          <p className="mt-1 text-xs text-[#8fa0bc]">
            Modular boundaries prepared for native CAD kernels, FEM solvers, and CLI slicers.
          </p>
          <ul className="mt-4 space-y-3 text-sm">
            {EXTERNAL_INTEGRATIONS.map((adapter) => (
              <li key={adapter.id} className="border-t border-[#172136] pt-3 first:border-t-0 first:pt-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium text-[#f1f4fa]">{adapter.name}</span>
                  <span className="text-xs text-[#8394b0]">
                    {adapter.status === 'available' ? 'Installed' : 'Not installed in runtime'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#8fa0bc]">{adapter.reason}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="cd-card p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold text-[#f1f4fa]">10-Stage Pipeline Execution</h3>
            <span className="text-[11px] text-[#8394b0] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
              {pipeline.total_duration_ms} ms · {pipeline.overall_status.toUpperCase()}
            </span>
          </div>
          <ul className="mt-4 divide-y divide-[#172136] text-xs">
            {pipeline.stages.map((stage) => (
              <li key={stage.id} className="flex items-start justify-between gap-4 py-2">
                <div className="min-w-0">
                  <span className="font-medium text-[#dce2ee]">{stage.agent}</span>
                  <p className="mt-0.5 text-[#7f8fa8]">{stage.summary}</p>
                </div>
                <span
                  className={`whitespace-nowrap shrink-0 text-[11px] tabular-nums ${
                    stage.status === 'passed'
                      ? 'text-[#C8A96B]'
                      : stage.status === 'blocked'
                        ? 'text-red-300'
                        : 'text-[#8bb8ee]'
                  }`}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {stage.status} · {stage.duration_ms}ms
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Independent 3-Level Audit & Engineering Knowledge Graph */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="cd-card p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold text-[#f1f4fa]">3-Level Prototype Audit</h3>
            <span className="text-xs font-medium text-[#C8A96B] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
              {audit.prototype_readiness_pct}% review checks · {audit.summary.unverified} unverified
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#7f8fa8]">{audit.disclaimer}</p>
          <ul className="mt-4 divide-y divide-[#172136] text-xs">
            {audit.findings.map((f) => (
              <li key={f.id} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0">
                  <span className="font-medium text-[#dce2ee]">
                    [{f.level.toUpperCase()}] {f.title}
                  </span>
                  <p className="mt-0.5 text-[#8394b0]">{f.evidence}</p>
                </div>
                <span
                  className={`whitespace-nowrap shrink-0 uppercase text-[10px] ${
                    f.status === 'passed'
                      ? 'text-[#C8A96B]'
                      : f.status === 'failed'
                        ? 'text-red-300'
                        : f.status === 'unverified'
                          ? 'text-[#98a8c2]'
                          : 'text-[#8bb8ee]'
                  }`}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {f.status}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="cd-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#f1f4fa]">Traceability Knowledge Graph</h3>
              <p className="mt-0.5 text-[11px] text-[#8394b0] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                {kg.nodes.length} nodes · {kg.edges.length} directed relationships
              </p>
            </div>
            <button
              type="button"
              onClick={downloadMermaid}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-1.5 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Mermaid (.mmd)
            </button>
          </div>
          <pre
            className="mt-4 max-h-[290px] overflow-auto rounded-lg bg-[#05080f] p-4 text-[11px] leading-5 text-[#a8b6cc]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {kg.mermaid}
          </pre>
        </div>
      </section>

      <TeamsDirectory result={result} onLaunchStarter={onLaunchStarter} />

      {/* System Settings & REST API Reference */}
      <section className="cd-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#f1f4fa]">System Settings & API Specification</h3>
            <p className="mt-1 text-xs text-[#8fa0bc]">
              Versioned REST endpoints mounted at <span className="text-[#dce2ee]" style={{ fontFamily: 'var(--font-mono)' }}>/api/v1</span> (with backward-compatible <span style={{ fontFamily: 'var(--font-mono)' }}>/api</span> alias).
            </p>
          </div>
          <a
            href="/api/v1/openapi.json"
            download="infinity_fabricator_openapi.json"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3 py-2 text-xs font-medium text-[#dce2ee] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            OpenAPI 3.1 JSON
          </a>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#1c2840] pt-4 text-xs sm:grid-cols-3">
          <div>
            <p className="text-[#8394b0]">Gemini AI Engine</p>
            <p className={`mt-1 font-medium ${aiConfigured ? 'text-[#C8A96B]' : 'text-[#dce2ee]'}`}>
              {aiConfigured ? 'Configured via server secret' : 'Key not set — Parametric Core active'}
            </p>
          </div>
          <div>
            <p className="text-[#8394b0]">Project Persistence</p>
            <p className="mt-1 font-medium text-[#dce2ee]">
              Browser local storage + JSON backup import/export
            </p>
          </div>
          <div>
            <p className="text-[#8394b0]">Rate & Safety Guards</p>
            <p className="mt-1 font-medium text-[#dce2ee]">
              Sliding-window API limits · No auto machine execution
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
