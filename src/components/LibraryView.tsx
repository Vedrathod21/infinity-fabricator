import { useMemo, useState } from 'react';
import { Trash2, ArrowUpRight } from 'lucide-react';
import type { FabricationResult } from '../lib/models.ts';

interface LibraryViewProps {
  history: FabricationResult[];
  activeId: string | null;
  onOpenDesign: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function LibraryView({
  history,
  activeId,
  onOpenDesign,
  onDelete,
}: LibraryViewProps) {
  const [materialFilter, setMaterialFilter] = useState<string>('All');
  const [search, setSearch] = useState('');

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1f2c48] pb-5">
        <div>
          <h2
            className="text-3xl font-semibold text-[#f1f4fa]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Design Library
          </h2>
          <p className="mt-1 text-sm text-[#98a8c2]">
            {history.length} saved fabrication {history.length === 1 ? 'package' : 'packages'}
          </p>
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search designs or materials..."
          className="w-full rounded-lg border border-[#263657] bg-[#080d18] px-3.5 py-2 text-sm text-[#e6ecf7] placeholder-[#677894] focus:border-[#C8A96B] focus:outline-none sm:w-72"
        />
      </div>

      {/* Interactive material filter buttons */}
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

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-12 text-center text-sm text-[#8394b0]">
          No designs match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const isActive = item.design.design_id === activeId;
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
                  <span
                    className="text-xs text-[#b7c5dc] tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {item.design.components.length} parts · $
                    {item.plan.estimated_total_cost_usd.toFixed(2)}
                  </span>
                  <div className="flex items-center gap-2">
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
