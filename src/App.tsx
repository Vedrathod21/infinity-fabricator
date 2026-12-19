import { useEffect, useState } from 'react';
import {
  Download,
  Layers,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wrench,
  Clock,
  DollarSign,
  Gauge,
  Flame,
  Cpu,
  FileJson,
  FileText,
  ClipboardList,
} from 'lucide-react';
import type { FabricationResult } from './lib/models.ts';

type DetailTab = 'overview' | 'components' | 'simulation' | 'manufacturing' | 'exports';

function formatDims(dims: Record<string, number>): string {
  return Object.entries(dims)
    .map(([k, v]) => `${k}: ${Number(v).toFixed(1)}`)
    .join(' × ');
}

function complexityColor(complexity: string): string {
  switch (complexity) {
    case 'advanced':
      return 'text-[#c9b3ff] border-[#6550A0]/60 bg-[#6550A0]/20';
    case 'complex':
      return 'text-[#e3c68b] border-[#C8A96B]/50 bg-[#C8A96B]/15';
    case 'moderate':
      return 'text-[#8bb8ee] border-[#315D91]/60 bg-[#315D91]/20';
    default:
      return 'text-[#b5c2d9] border-[#4b5b78]/50 bg-[#182238]/60';
  }
}

export default function App() {
  const [idea, setIdea] = useState('');
  const [designName, setDesignName] = useState('');
  const [history, setHistory] = useState<FabricationResult[]>([]);
  const [demos, setDemos] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState('0.1.0');

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      try {
        const [verRes, histRes, demoRes] = await Promise.all([
          fetch('/api/version'),
          fetch('/api/history'),
          fetch('/api/demos'),
        ]);
        if (!verRes.ok || !histRes.ok || !demoRes.ok) {
          throw new Error('Failed to load initial fabrication data');
        }
        const verData = (await verRes.json()) as { version: string };
        const histData = (await histRes.json()) as { history: FabricationResult[] };
        const demoData = (await demoRes.json()) as { demos: string[] };

        if (cancelled) return;
        setVersion(verData.version);
        setHistory(histData.history);
        setDemos(demoData.demos);
        if (histData.history.length > 0) {
          setSelectedId(histData.history[0].design.design_id);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to reach fabrication server');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = history.find((item) => item.design.design_id === selectedId) ?? history[0] ?? null;

  async function handleFabricate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = idea.trim();
    if (!trimmed) {
      setError('Enter a natural-language idea before fabricating.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/fabricate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: trimmed,
          name: designName.trim() || undefined,
        }),
      });
      const data = (await res.json()) as FabricationResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Fabrication failed');
      }
      setHistory((prev) => [data, ...prev]);
      setSelectedId(data.design.design_id);
      setActiveTab('overview');
      setIdea('');
      setDesignName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fabrication request failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) return;
      setHistory((prev) => {
        const next = prev.filter((item) => item.design.design_id !== id);
        if (selectedId === id) {
          setSelectedId(next[0]?.design.design_id ?? null);
        }
        return next;
      });
    } catch {
      // ignore network error silently
    }
  }

  function handleExport(id: string, format: 'json' | 'md' | 'txt') {
    const url = `/api/results/${encodeURIComponent(id)}/export/${format}`;
    const link = document.createElement('a');
    link.href = url;
    link.download = '';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  const tabs: Array<{ id: DetailTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'components', label: 'Components' },
    { id: 'simulation', label: 'Simulation' },
    { id: 'manufacturing', label: 'Manufacturing Plan' },
    { id: 'exports', label: 'Artifacts' },
  ];

  return (
    <div className="min-h-screen bg-[#06080f] text-[#dce2ee]">
      {/* Subtle top bar */}
      <header className="border-b border-[#1c2740] bg-[#0a0f1c]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <div className="flex items-baseline gap-3">
              <h1
                className="text-2xl font-semibold tracking-wider text-[#C8A96B]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                INFINITY FABRICATOR
              </h1>
              <span
                className="text-xs tracking-widest text-[#7f8fa8]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                v{version}
              </span>
            </div>
            <p className="mt-0.5 text-xs tracking-wide text-[#9aa8c0]">
              Cloud Dynasty · Beyond Boundaries. Beyond Time.
            </p>
          </div>
          <p className="max-w-md text-right text-[11px] leading-relaxed text-[#7c8ca6]">
            Prototype generative design system. Professional engineering validation required before
            physical production.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-6">
        {/* Idea Input Panel */}
        <section className="mb-6 rounded-xl border border-[#1f2c48] bg-[#0b1120] p-5">
          <form onSubmit={handleFabricate} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
              <div className="lg:col-span-3">
                <label
                  htmlFor="idea-input"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#C8A96B]"
                >
                  Natural-Language Idea
                </label>
                <input
                  id="idea-input"
                  type="text"
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  placeholder="e.g., A PLA phone stand 120mm tall with adjustable angle"
                  className="w-full rounded-lg border border-[#263657] bg-[#070b14] px-3.5 py-2.5 text-sm text-[#e6ecf7] placeholder-[#5e6e8a] focus:border-[#C8A96B] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="name-input"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#8fa0bc]"
                >
                  Design Title (optional)
                </label>
                <input
                  id="name-input"
                  type="text"
                  value={designName}
                  onChange={(e) => setDesignName(e.target.value)}
                  placeholder="Auto-generated if empty"
                  className="w-full rounded-lg border border-[#263657] bg-[#070b14] px-3.5 py-2.5 text-sm text-[#e6ecf7] placeholder-[#5e6e8a] focus:border-[#315D91] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] uppercase tracking-wider text-[#6e7f9b]">
                  Samples:
                </span>
                {demos.map((demo, idx) => (
                  <button
                    key={demo}
                    type="button"
                    onClick={() => {
                      setIdea(demo);
                      setError(null);
                    }}
                    className="rounded-md border border-[#233252] bg-[#10182b] px-2.5 py-1 text-xs text-[#b7c5dc] transition hover:border-[#315D91] hover:text-white"
                  >
                    Demo {idx + 1}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg border border-[#C8A96B]/70 bg-[#C8A96B] px-5 py-2 text-sm font-semibold text-[#080c15] transition hover:bg-[#d8bc82] disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {submitting ? 'Fabricating…' : 'Fabricate'}
              </button>
            </div>

            {error && (
              <p className="rounded-md border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-300">
                {error}
              </p>
            )}
          </form>
        </section>

        {/* Main Workspace: History Sidebar + Result Detail */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* History List */}
          <aside className="lg:col-span-4 xl:col-span-3">
            <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#C8A96B]">
                  Fabrication History
                </h2>
                <span
                  className="text-xs text-[#7888a3]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {history.length}
                </span>
              </div>

              {loading ? (
                <p className="py-6 text-center text-xs text-[#7888a3]">Loading designs…</p>
              ) : history.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#7888a3]">
                  No fabrications yet. Enter an idea above to begin.
                </p>
              ) : (
                <ul className="space-y-2">
                  {history.map((item) => {
                    const isActive = selected?.design.design_id === item.design.design_id;
                    return (
                      <li key={item.design.design_id}>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedId(item.design.design_id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedId(item.design.design_id);
                            }
                          }}
                          className={`group cursor-pointer rounded-lg border p-3 transition ${
                            isActive
                              ? 'border-[#C8A96B]/70 bg-[#121b30]'
                              : 'border-[#1d2942] bg-[#080d18] hover:border-[#315D91]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="line-clamp-1 text-sm font-medium text-[#e4eaf5]">
                              {item.design.title}
                            </p>
                            <button
                              type="button"
                              aria-label="Remove design"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDelete(item.design.design_id);
                              }}
                              className="rounded p-1 text-[#5e6e8a] opacity-0 transition hover:bg-red-950/40 hover:text-red-300 group-hover:opacity-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#8394b0]">
                            <span style={{ fontFamily: 'var(--font-mono)' }}>
                              {item.design.design_id}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 uppercase tracking-wide ${complexityColor(
                                item.design.complexity,
                              )}`}
                            >
                              {item.design.complexity}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#98a8c2]">
                            <span>{item.design.components.length} components</span>
                            <span style={{ fontFamily: 'var(--font-mono)' }}>
                              ${item.plan.estimated_total_cost_usd.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          {/* Detail Panel */}
          <section className="lg:col-span-8 xl:col-span-9">
            {!selected ? (
              <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-12 text-center text-sm text-[#7f8fa8]">
                Select a fabrication package or submit a new idea above.
              </div>
            ) : (
              <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120]">
                {/* Header */}
                <div className="border-b border-[#1f2c48] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded border border-[#315D91]/60 bg-[#315D91]/20 px-2 py-0.5 text-[11px] text-[#8bb8ee]"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          ID: {selected.design.design_id}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] uppercase tracking-wide ${complexityColor(
                            selected.design.complexity,
                          )}`}
                        >
                          {selected.design.complexity}
                        </span>
                        <span className="rounded border border-[#6550A0]/60 bg-[#6550A0]/20 px-2 py-0.5 text-[11px] text-[#c9b3ff]">
                          {selected.status}
                        </span>
                      </div>
                      <h2
                        className="mt-2 text-2xl font-semibold text-[#f1f4fa]"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {selected.design.title}
                      </h2>
                      <p className="mt-1 text-sm text-[#98a8c2]">{selected.idea}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleExport(selected.design.design_id, 'json')}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#2a3b5e] bg-[#10182b] px-3 py-1.5 text-xs text-[#dce2ee] transition hover:border-[#C8A96B]"
                      >
                        <FileJson className="h-3.5 w-3.5 text-[#C8A96B]" />
                        JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport(selected.design.design_id, 'md')}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#2a3b5e] bg-[#10182b] px-3 py-1.5 text-xs text-[#dce2ee] transition hover:border-[#C8A96B]"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#8bb8ee]" />
                        Markdown
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport(selected.design.design_id, 'txt')}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#2a3b5e] bg-[#10182b] px-3 py-1.5 text-xs text-[#dce2ee] transition hover:border-[#C8A96B]"
                      >
                        <ClipboardList className="h-3.5 w-3.5 text-[#c9b3ff]" />
                        Mfg TXT
                      </button>
                    </div>
                  </div>

                  {/* Summary Metrics */}
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-3">
                      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#7f8fa8]">
                        <Layers className="h-3.5 w-3.5 text-[#8bb8ee]" />
                        Components
                      </div>
                      <p
                        className="mt-1 text-xl font-semibold text-white"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {selected.design.components.length}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-3">
                      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#7f8fa8]">
                        <DollarSign className="h-3.5 w-3.5 text-[#C8A96B]" />
                        Est. Total Cost
                      </div>
                      <p
                        className="mt-1 text-xl font-semibold text-[#C8A96B]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        ${selected.plan.estimated_total_cost_usd.toFixed(2)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-3">
                      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#7f8fa8]">
                        <Clock className="h-3.5 w-3.5 text-[#8bb8ee]" />
                        Est. Total Time
                      </div>
                      <p
                        className="mt-1 text-xl font-semibold text-white"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {selected.plan.estimated_total_time_hours.toFixed(1)} h
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-3">
                      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#7f8fa8]">
                        <Gauge className="h-3.5 w-3.5 text-[#c9b3ff]" />
                        Integrity Score
                      </div>
                      <p
                        className="mt-1 text-xl font-semibold text-[#c9b3ff]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {selected.simulation.structural_integrity_score.toFixed(2)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap gap-1 border-b border-[#1f2c48] bg-[#090e1a] px-4 pt-2">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`border-b-2 px-3.5 py-2.5 text-xs font-medium uppercase tracking-wider transition ${
                        activeTab === tab.id
                          ? 'border-[#C8A96B] text-[#C8A96B]'
                          : 'border-transparent text-[#7f8fa8] hover:text-[#dce2ee]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Tab Body */}
                <div className="p-5">
                  {activeTab === 'overview' && (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C8A96B]">
                            Overall Dimensions (mm)
                          </h3>
                          <p
                            className="mt-2 text-sm text-[#e4eaf5]"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {formatDims(selected.design.overall_dimensions_mm)}
                          </p>
                          <p className="mt-3 text-xs text-[#8394b0]">
                            Estimated print/process time:{' '}
                            <span className="text-[#dce2ee]">
                              {selected.design.estimated_print_time_hours} h
                            </span>{' '}
                            · Material cost:{' '}
                            <span className="text-[#dce2ee]">
                              ${selected.design.estimated_total_cost_usd.toFixed(2)}
                            </span>
                          </p>
                        </div>

                        <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8bb8ee]">
                            Material Breakdown
                          </h3>
                          <ul className="mt-2 space-y-1.5 text-sm">
                            {selected.plan.materials.map((m) => (
                              <li key={m.material} className="flex items-center justify-between">
                                <span className="text-[#dce2ee]">{m.material}</span>
                                <span
                                  className="text-xs text-[#9aa8c0]"
                                  style={{ fontFamily: 'var(--font-mono)' }}
                                >
                                  {m.quantity_grams.toFixed(1)} g · ${m.estimated_cost_usd.toFixed(2)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C8A96B]">
                          Design Notes
                        </h3>
                        <ul className="mt-2 space-y-1.5 text-sm text-[#b7c5dc]">
                          {selected.design.design_notes.map((note) => (
                            <li key={note} className="flex gap-2">
                              <span className="text-[#C8A96B]">•</span>
                              <span>{note}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {activeTab === 'components' && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-[#1f2c48] text-xs uppercase tracking-wider text-[#8394b0]">
                          <tr>
                            <th className="py-2.5 pr-4">Order</th>
                            <th className="py-2.5 pr-4">Component</th>
                            <th className="py-2.5 pr-4">Material</th>
                            <th className="py-2.5 pr-4">Process</th>
                            <th className="py-2.5 pr-4">Dimensions (mm)</th>
                            <th className="py-2.5">Qty</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1a243a]">
                          {selected.design.components.map((comp) => (
                            <tr key={`${comp.name}-${comp.assembly_order}`}>
                              <td
                                className="py-3 pr-4 text-xs text-[#8bb8ee]"
                                style={{ fontFamily: 'var(--font-mono)' }}
                              >
                                {comp.assembly_order}
                              </td>
                              <td className="py-3 pr-4">
                                <p className="font-medium text-white">{comp.name}</p>
                                <p className="mt-0.5 text-xs text-[#8394b0]">{comp.description}</p>
                              </td>
                              <td className="py-3 pr-4 text-[#C8A96B]">{comp.material}</td>
                              <td className="py-3 pr-4 text-[#b7c5dc]">{comp.process}</td>
                              <td
                                className="py-3 pr-4 text-xs text-[#9aa8c0]"
                                style={{ fontFamily: 'var(--font-mono)' }}
                              >
                                {formatDims(comp.dimensions_mm)}
                              </td>
                              <td
                                className="py-3 text-[#e4eaf5]"
                                style={{ fontFamily: 'var(--font-mono)' }}
                              >
                                {comp.quantity}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {activeTab === 'simulation' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4">
                          <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#7f8fa8]">
                            <Gauge className="h-4 w-4 text-[#c9b3ff]" />
                            Structural Integrity
                          </div>
                          <p
                            className="mt-2 text-2xl font-semibold text-white"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {selected.simulation.structural_integrity_score.toFixed(2)} / 1.00
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4">
                          <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#7f8fa8]">
                            <Flame className="h-4 w-4 text-[#C8A96B]" />
                            Thermal Risk
                          </div>
                          <p className="mt-2 text-2xl font-semibold capitalize text-[#C8A96B]">
                            {selected.simulation.thermal_risk}
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4">
                          <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#7f8fa8]">
                            <Cpu className="h-4 w-4 text-[#8bb8ee]" />
                            Confidence
                          </div>
                          <p
                            className="mt-2 text-2xl font-semibold text-[#8bb8ee]"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {(selected.simulation.simulation_confidence * 100).toFixed(0)}%
                          </p>
                        </div>
                      </div>

                      {selected.simulation.stress_hotspots.length > 0 && (
                        <div className="rounded-lg border border-[#C8A96B]/40 bg-[#C8A96B]/10 p-4">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C8A96B]">
                            Stress Hotspots
                          </h3>
                          <ul className="mt-2 space-y-1 text-sm text-[#f0dec0]">
                            {selected.simulation.stress_hotspots.map((hotspot) => (
                              <li key={hotspot}>• {hotspot}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8bb8ee]">
                          Recommendations
                        </h3>
                        <ul className="mt-2 space-y-1.5 text-sm text-[#b7c5dc]">
                          {selected.simulation.recommendations.map((rec) => (
                            <li key={rec} className="flex gap-2">
                              <span className="text-[#8bb8ee]">•</span>
                              <span>{rec}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {activeTab === 'manufacturing' && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4 md:col-span-2">
                        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C8A96B]">
                          <Wrench className="h-3.5 w-3.5" />
                          Process Sequence
                        </h3>
                        <ol className="mt-2 space-y-1.5 text-sm text-[#cbd6e8]">
                          {selected.plan.process_sequence.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>

                      <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8bb8ee]">
                          G-code / Slice Hints
                        </h3>
                        <ul className="mt-2 space-y-1.5 text-sm text-[#b7c5dc]">
                          {selected.plan.gcode_hints.map((hint) => (
                            <li key={hint}>• {hint}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#c9b3ff]">
                          Robotic Assembly Guidance
                        </h3>
                        <ul className="mt-2 space-y-1.5 text-sm text-[#b7c5dc]">
                          {selected.plan.robotic_instructions.map((inst) => (
                            <li key={inst}>• {inst}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4">
                        <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C8A96B]">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Safety Notes
                        </h3>
                        <ul className="mt-2 space-y-1.5 text-sm text-[#b7c5dc]">
                          {selected.plan.safety_notes.map((note) => (
                            <li key={note}>• {note}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-lg border border-[#1d2942] bg-[#080d18] p-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8bb8ee]">
                          Quality Checks
                        </h3>
                        <ul className="mt-2 space-y-1.5 text-sm text-[#b7c5dc]">
                          {selected.plan.quality_checks.map((qc) => (
                            <li key={qc}>• {qc}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {activeTab === 'exports' && (
                    <div className="space-y-4">
                      <p className="text-sm text-[#98a8c2]">
                        Download the exact fabrication package artifacts matching the original CLI
                        exporters.
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <button
                          type="button"
                          onClick={() => handleExport(selected.design.design_id, 'json')}
                          className="flex items-center justify-between rounded-lg border border-[#243454] bg-[#080d18] p-4 text-left transition hover:border-[#C8A96B]"
                        >
                          <div>
                            <p className="text-sm font-medium text-white">JSON Result</p>
                            <p
                              className="mt-0.5 text-xs text-[#7f8fa8]"
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {selected.design.design_id}_result.json
                            </p>
                          </div>
                          <Download className="h-4 w-4 text-[#C8A96B]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExport(selected.design.design_id, 'md')}
                          className="flex items-center justify-between rounded-lg border border-[#243454] bg-[#080d18] p-4 text-left transition hover:border-[#315D91]"
                        >
                          <div>
                            <p className="text-sm font-medium text-white">Markdown Report</p>
                            <p
                              className="mt-0.5 text-xs text-[#7f8fa8]"
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {selected.design.design_id}_report.md
                            </p>
                          </div>
                          <Download className="h-4 w-4 text-[#8bb8ee]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExport(selected.design.design_id, 'txt')}
                          className="flex items-center justify-between rounded-lg border border-[#243454] bg-[#080d18] p-4 text-left transition hover:border-[#6550A0]"
                        >
                          <div>
                            <p className="text-sm font-medium text-white">Manufacturing Summary</p>
                            <p
                              className="mt-0.5 text-xs text-[#7f8fa8]"
                              style={{ fontFamily: 'var(--font-mono)' }}
                            >
                              {selected.design.design_id}_manufacturing.txt
                            </p>
                          </div>
                          <Download className="h-4 w-4 text-[#c9b3ff]" />
                        </button>
                      </div>

                      <div className="rounded-lg border border-[#1d2942] bg-[#05080f] p-4">
                        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#7f8fa8]">
                          JSON Preview
                        </h3>
                        <pre
                          className="max-h-80 overflow-auto text-xs leading-relaxed text-[#b7c5dc]"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {JSON.stringify(selected, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
