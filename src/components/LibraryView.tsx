import { useMemo, useRef, useState } from 'react';
import { Trash2, ArrowUpRight, Copy, Upload, Download, Scale } from 'lucide-react';
import { calculateCostBreakdown, runAnalyticalEvaluation } from '../lib/engineeringPhysics.ts';
import type { FabricationResult } from '../lib/models.ts';

interface LibraryViewProps {
  history: FabricationResult[];
  activeId: string | null;
  onOpenDesign: (id: string) => void;
  onDuplicate: (item: FabricationResult) => void;
  onDelete: (id: string) => void;
  onImportBundle: (items: FabricationResult[]) => void;
}

export default function LibraryView({
  history,
  activeId,
  onOpenDesign,
  onDuplicate,
  onDelete,
  onImportBundle,
}: LibraryViewProps) {
  const [materialFilter, setMaterialFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const compared = useMemo(
    () =>
      compareIds
        .map((id) => history.find((item) => item.design.design_id === id))
        .filter((item): item is FabricationResult => Boolean(item)),
    [compareIds, history],
  );

  const materials = useMemo(() => {
    const set = new Set<string>();
    history.forEach((item) => {
      if (item.design.components[0]?.material) {
        set.add(item.design.components[0].material);
      }
    });
    return ['All', ...Array.from(set)];
  }, [history]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      const mat = item.design.components[0]?.material ?? '';
      if (materialFilter !== 'All' && mat !== materialFilter) return false;
      if (!q) return true;
      return (
        item.design.title.toLowerCase().includes(q) ||
        item.idea.toLowerCase().includes(q) ||
        mat.toLowerCase().includes(q)
      );
    });
  }, [history, materialFilter, search]);

  function handleExportBundle() {
    const blob = new Blob([JSON.stringify({ version: '1.0', projects: history }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'infinity_fabricator_projects.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('Backup file exceeds the 5 MB import limit.');
      }
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawList: unknown[] = Array.isArray(parsed?.projects)
        ? parsed.projects
        : parsed?.design && parsed?.plan
          ? [parsed]
          : [];
      const list = rawList.slice(0, 40).filter((item): item is FabricationResult => {
        if (!item || typeof item !== 'object') return false;
        const rec = item as Partial<FabricationResult>;
        if (
          typeof rec.design?.design_id !== 'string' ||
          typeof rec.design?.title !== 'string' ||
          !rec.design.overall_dimensions_mm ||
          typeof rec.design.overall_dimensions_mm !== 'object' ||
          !Array.isArray(rec.design?.components) ||
          rec.design.components.length === 0 ||
          rec.design.components.length > 40 ||
          !rec.simulation ||
          typeof rec.simulation !== 'object' ||
          !Array.isArray(rec.plan?.materials)
        ) {
          return false;
        }
        return rec.design.components.every(
          (c) =>
            Boolean(c) &&
            typeof c === 'object' &&
            typeof c.name === 'string' &&
            c.dimensions_mm !== null &&
            typeof c.dimensions_mm === 'object',
        );
      });
      if (list.length === 0) {
        throw new Error('File does not contain valid Infinity Fabricator project records.');
      }
      onImportBundle(list);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Unable to parse project JSON.');
    } finally {
      e.target.value = '';
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#252F3D] pb-5">
        <div>
          <p className="text-xs tracking-[0.2em] text-[#AAB7C8]" style={{ fontFamily: 'var(--cd-label)' }}>
            06 · The Legacy
          </p>
          <h2
            className="mt-1 text-3xl font-semibold text-[#F4F3EF]"
            style={{ fontFamily: 'var(--cd-heading)' }}
          >
            Project Library & Backups
          </h2>
          <p className="mt-1 text-sm text-[#929CAB]">
            {history.length} saved fabrication {history.length === 1 ? 'package' : 'packages'} · Auto-persisted in browser storage
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            aria-label="Search saved designs or materials"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search designs or materials..."
            className="w-full rounded-[10px] border border-[#252F3D] bg-[#080F1D] px-3.5 py-2 text-sm text-[#F4F3EF] placeholder-[#929CAB]/75 focus:border-[#C8A96B] focus:outline-none sm:w-64"
          />
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#252F3D] bg-[#080F1D] px-3 py-2 text-xs font-medium text-[#D9E0E8] hover:border-[#C8A96B] whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            Import
          </button>
          <button
            type="button"
            onClick={handleExportBundle}
            className="cd-btn-metallic inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Backup JSON
          </button>
        </div>
      </div>

      {importError && (
        <p className="rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2 text-xs text-red-300">
          {importError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {materials.map((mat) => (
          <button
            key={mat}
            type="button"
            onClick={() => setMaterialFilter(mat)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
              materialFilter === mat
                ? 'bg-[#C8A96B] text-[#080c15]'
                : 'bg-[#0d1424] text-[#9aa8c0] hover:text-white'
            }`}
          >
            {mat}
          </button>
        ))}
      </div>

      {compared.length === 2 && (() => {
        const [a, b] = compared;
        const aa = runAnalyticalEvaluation(a);
        const ab = runAnalyticalEvaluation(b);
        const ca = calculateCostBreakdown(a);
        const cb = calculateCostBreakdown(b);
        const rows: Array<[string, string, string]> = [
          ['Primary Material', a.design.components[0]?.material ?? '-', b.design.components[0]?.material ?? '-'],
          ['Components', String(a.design.components.length), String(b.design.components.length)],
          [
            'Dimensions (mm)',
            `${(a.design.overall_dimensions_mm.length ?? 0).toFixed(0)}×${(a.design.overall_dimensions_mm.width ?? 0).toFixed(0)}×${(a.design.overall_dimensions_mm.height ?? 0).toFixed(0)}`,
            `${(b.design.overall_dimensions_mm.length ?? 0).toFixed(0)}×${(b.design.overall_dimensions_mm.width ?? 0).toFixed(0)}×${(b.design.overall_dimensions_mm.height ?? 0).toFixed(0)}`,
          ],
          ['Est. Unit Cost', `$${ca.unit_total_usd.toFixed(2)}`, `$${cb.unit_total_usd.toFixed(2)}`],
          ['Build Time', `${a.plan.estimated_total_time_hours.toFixed(1)} h`, `${b.plan.estimated_total_time_hours.toFixed(1)} h`],
          ['Energy Est.', `${ca.energy_kwh_est} kWh`, `${cb.energy_kwh_est} kWh`],
          ['Safety Factor (est.)', `${aa.factor_of_safety.toFixed(2)}×`, `${ab.factor_of_safety.toFixed(2)}×`],
          ['Thermal Margin', `${aa.thermal_margin_c} °C`, `${ab.thermal_margin_c} °C`],
          ['DFA Score', `${aa.dfa_score}/100`, `${ab.dfa_score}/100`],
        ];
        return (
          <section className="rounded-xl border border-[#C8A96B]/45 bg-[#0b1120] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[#f1f4fa]">Side-by-Side Design Comparison</h3>
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="text-xs text-[#C8A96B] hover:underline"
              >
                Clear comparison
              </button>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm tabular-nums">
                <thead className="border-b border-[#1c2840] text-xs text-[#8394b0]">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Metric</th>
                    <th className="py-2 pr-4 font-medium text-[#f1f4fa]">{a.design.title}</th>
                    <th className="py-2 font-medium text-[#f1f4fa]">{b.design.title}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#162034]" style={{ fontFamily: 'var(--font-mono)' }}>
                  {rows.map(([label, va, vb]) => (
                    <tr key={label}>
                      <td className="py-2 pr-4 text-xs text-[#98a8c2]" style={{ fontFamily: 'var(--font-sans)' }}>
                        {label}
                      </td>
                      <td className="py-2 pr-4 text-xs text-[#dce2ee]">{va}</td>
                      <td className="py-2 text-xs text-[#C8A96B]">{vb}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })()}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-12 text-center text-sm text-[#8394b0]">
          No designs match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const isActive = item.design.design_id === activeId;
            const isCompared = compareIds.includes(item.design.design_id);
            const mat = item.design.components[0]?.material ?? 'PLA';
            return (
              <article
                key={item.design.design_id}
                className={`flex flex-col justify-between rounded-xl border p-5 transition ${
                  isActive
                    ? 'border-[#C8A96B]/70 bg-[#10182b]'
                    : 'border-[#1f2c48] bg-[#0b1120] hover:border-[#315D91]'
                }`}
              >
                <div>
                  <p className="text-xs text-[#8fa0bc]">
                    {mat} · {item.design.complexity} ·{' '}
                    {item.engine_source === 'gemini-ai' ? 'Gemini AI' : 'Parametric Core'}
                  </p>
                  <h3
                    className="mt-1.5 text-xl font-semibold text-[#f1f4fa]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {item.design.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#98a8c2]">
                    {item.idea}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#1c2840] pt-4">
                  <span className="text-xs text-[#b7c5dc] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                    {item.design.components.length} parts · ${item.plan.estimated_total_cost_usd.toFixed(2)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={isCompared}
                      onClick={() => toggleCompare(item.design.design_id)}
                      aria-label={`Compare ${item.design.title}`}
                      title="Select for side-by-side comparison"
                      className={`rounded-md p-1.5 transition ${
                        isCompared
                          ? 'bg-[#C8A96B]/20 text-[#C8A96B]'
                          : 'text-[#7f8fa8] hover:bg-[#1a2640] hover:text-white'
                      }`}
                    >
                      <Scale className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicate(item)}
                      aria-label={`Duplicate ${item.design.title}`}
                      className="rounded-md p-1.5 text-[#7f8fa8] transition hover:bg-[#1a2640] hover:text-white"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.design.design_id)}
                      aria-label={`Delete ${item.design.title}`}
                      className="rounded-md p-1.5 text-[#7f8fa8] transition hover:bg-red-950/40 hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDesign(item.design.design_id)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#162138] px-3 py-1.5 text-xs font-medium text-[#e6ecf7] transition hover:bg-[#C8A96B] hover:text-[#080c15] whitespace-nowrap shrink-0"
                    >
                      Open
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
