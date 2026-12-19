import { Download } from 'lucide-react';
import type { FabricationResult } from '../lib/models.ts';

interface ManufacturingViewProps {
  result: FabricationResult;
  onExport: (id: string, format: 'json' | 'md' | 'txt' | 'gcode') => void;
}

export default function ManufacturingView({ result, onExport }: ManufacturingViewProps) {
  const { design, plan } = result;
  const designId = design.design_id;

  return (
    <div className="space-y-8">
      {/* Header strip + Export actions */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1f2c48] pb-5">
        <div>
          <h2
            className="text-3xl font-semibold text-[#f1f4fa]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Manufacturing Package
          </h2>
          <p className="mt-1 text-sm text-[#98a8c2] tabular-nums">
            {design.title} · {plan.estimated_total_time_hours.toFixed(1)} h total · $
            {plan.estimated_total_cost_usd.toFixed(2)} est.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onExport(designId, 'gcode')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8A96B] px-4 py-2 text-xs font-semibold text-[#080c15] transition hover:bg-[#d8bc82] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Download G-Code
          </button>
          <button
            type="button"
            onClick={() => onExport(designId, 'md')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3.5 py-2 text-xs font-medium text-[#dce2ee] transition hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            Markdown Report
          </button>
          <button
            type="button"
            onClick={() => onExport(designId, 'txt')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3.5 py-2 text-xs font-medium text-[#dce2ee] transition hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            Shop Summary
          </button>
          <button
            type="button"
            onClick={() => onExport(designId, 'json')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-3.5 py-2 text-xs font-medium text-[#dce2ee] transition hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            JSON Spec
          </button>
        </div>
      </div>

      {/* Bill of Materials Table */}
      <section className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6">
        <h3 className="text-base font-semibold text-[#f1f4fa]">Material Requirements</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#1c2840] text-xs text-[#8394b0]">
              <tr>
                <th className="py-2.5 pr-4 font-medium">Material</th>
                <th className="py-2.5 pr-4 font-medium text-right">Quantity</th>
                <th className="py-2.5 pr-4 font-medium text-right">Est. Cost</th>
                <th className="py-2.5 pr-4 font-medium">Supplier Hint</th>
                <th className="py-2.5 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#172136]">
              {plan.materials.map((m) => (
                <tr key={m.material}>
                  <td className="py-3 pr-4 font-medium text-[#f1f4fa]">{m.material}</td>
                  <td
                    className="py-3 pr-4 text-right text-[#dce2ee] tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {m.quantity_grams.toFixed(1)} g
                  </td>
                  <td
                    className="py-3 pr-4 text-right text-[#C8A96B] tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    ${m.estimated_cost_usd.toFixed(2)}
                  </td>
                  <td className="py-3 pr-4 text-[#a8b6cc]">{m.supplier_hint}</td>
                  <td className="py-3 text-[#8394b0]">{m.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Process Sequence & Robotic Instructions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Process Sequence</h3>
          <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#b7c5dc]">
            {plan.process_sequence.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

        <section className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Robotic Workcell Instructions</h3>
          <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#b7c5dc]">
            {plan.robotic_instructions.map((inst, idx) => (
              <li key={inst} className="flex gap-3">
                <span
                  className="text-xs text-[#C8A96B] tabular-nums pt-0.5 shrink-0"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{inst}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Slicer Hints & G-code Preview */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6 lg:col-span-5">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Slicer & Toolpath Parameters</h3>
          <ul className="mt-4 space-y-2 text-sm text-[#b7c5dc]">
            {plan.gcode_hints.map((hint) => (
              <li key={hint}>• {hint}</li>
            ))}
          </ul>
          <div className="mt-6 border-t border-[#1c2840] pt-5">
            <h4 className="text-xs font-medium text-[#C8A96B]">Safety Checklist</h4>
            <ul className="mt-2 space-y-1.5 text-sm text-[#a8b6cc]">
              {plan.safety_notes.map((s) => (
                <li key={s}>• {s}</li>
              ))}
            </ul>
          </div>
          <div className="mt-5 border-t border-[#1c2840] pt-5">
            <h4 className="text-xs font-medium text-[#8bb8ee]">Quality Verification</h4>
            <ul className="mt-2 space-y-1.5 text-sm text-[#a8b6cc]">
              {plan.quality_checks.map((q) => (
                <li key={q}>• {q}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-[#1f2c48] bg-[#070b14] p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-[#f1f4fa]">G-Code Toolpath Preview</h3>
            <span
              className="text-xs text-[#8394b0]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {designId}_toolpath.gcode
            </span>
          </div>
          <pre
            className="mt-4 max-h-[420px] overflow-auto rounded-lg bg-[#05080f] p-4 text-xs leading-6 text-[#b7c5dc]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {plan.gcode_preview ?? '; No toolpath preview generated.'}
          </pre>
        </div>
      </section>
    </div>
  );
}
