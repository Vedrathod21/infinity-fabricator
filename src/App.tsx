import { useEffect, useRef, useState } from 'react';
import type { FabricationResult } from './lib/models.ts';
import CadViewport from './components/CadViewport.tsx';
import SimulationView from './components/SimulationView.tsx';
import ManufacturingView from './components/ManufacturingView.tsx';
import LibraryView from './components/LibraryView.tsx';

type NavSection = 'studio' | 'simulation' | 'manufacturing' | 'library';
type EngineMode = 'gemini-ai' | 'parametric-core';

const STORAGE_KEY = 'infinity_fabricator_custom_designs_v2';

function formatDims(dims: Record<string, number>): string {
  return Object.entries(dims)
    .map(([k, v]) => `${Number(v).toFixed(0)}${k === 'diameter' ? 'Ø' : ''}`)
    .join(' × ');
}

function loadSavedDesigns(): FabricationResult[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomDesigns(items: FabricationResult[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 30)));
  } catch {
    // ignore storage quota errors
  }
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('studio');
  const [idea, setIdea] = useState('');
  const [designName, setDesignName] = useState('');
  const [engineMode, setEngineMode] = useState<EngineMode>('parametric-core');
  const [aiConfigured, setAiConfigured] = useState(false);

  const [history, setHistory] = useState<FabricationResult[]>([]);
  const [demos, setDemos] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedComponentIndex, setSelectedComponentIndex] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ideaInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [verRes, histRes, demoRes] = await Promise.all([
          fetch('/api/version'),
          fetch('/api/history'),
          fetch('/api/demos'),
        ]);
        if (!verRes.ok || !histRes.ok || !demoRes.ok) {
          throw new Error('Unable to load initial fabrication data.');
        }
        const verData = (await verRes.json()) as { aiConfigured?: boolean };
        const histData = (await histRes.json()) as { history: FabricationResult[] };
        const demoData = (await demoRes.json()) as { demos: string[] };

        if (cancelled) return;
        const hasAi = Boolean(verData.aiConfigured);
        setAiConfigured(hasAi);
        if (hasAi) {
          setEngineMode('gemini-ai');
        }

        const savedLocal = loadSavedDesigns();
        const serverIds = new Set(histData.history.map((h) => h.design.design_id));
        const merged = [
          ...savedLocal.filter((item) => !serverIds.has(item.design.design_id)),
          ...histData.history,
        ];

        setHistory(merged);
        setDemos(demoData.demos);
        if (merged.length > 0) {
          setSelectedId(merged[0].design.design_id);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to reach fabrication server.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const selected =
    history.find((item) => item.design.design_id === selectedId) ?? history[0] ?? null;

  function focusNewDesign() {
    setActiveNav('studio');
    window.setTimeout(() => {
      ideaInputRef.current?.focus();
      ideaInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = idea.trim();
    if (!trimmed) {
      setError('Describe the physical object you want to engineer.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const endpoint = engineMode === 'gemini-ai' ? '/api/fabricate/ai' : '/api/fabricate';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: trimmed,
          name: designName.trim() || undefined,
        }),
      });
      const data = (await res.json()) as FabricationResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Design generation failed.');
      }

      setHistory((prev) => {
        const next = [data, ...prev];
        saveCustomDesigns([data, ...loadSavedDesigns()]);
        return next;
      });
      setSelectedId(data.design.design_id);
      setSelectedComponentIndex(null);
      setActiveNav('studio');
      setIdea('');
      setDesignName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Design generation failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await fetch(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch {
      // Remove locally even if already missing on server
    }
    setHistory((prev) => {
      const next = prev.filter((item) => item.design.design_id !== id);
      saveCustomDesigns(loadSavedDesigns().filter((item) => item.design.design_id !== id));
      if (selectedId === id) {
        setSelectedId(next[0]?.design.design_id ?? null);
        setSelectedComponentIndex(null);
      }
      return next;
    });
  }

  function handleExport(id: string, format: 'json' | 'md' | 'txt' | 'gcode') {
    const link = document.createElement('a');
    link.href = `/api/results/${encodeURIComponent(id)}/export/${format}`;
    link.download = '';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  const navItems: Array<{ id: NavSection; label: string }> = [
    { id: 'studio', label: 'CAD Studio' },
    { id: 'simulation', label: 'Simulation' },
    { id: 'manufacturing', label: 'Manufacturing' },
    { id: 'library', label: 'Library' },
  ];

  const primaryMaterial = selected?.design.components[0]?.material ?? 'PLA';

  return (
    <div className="min-h-screen bg-[#06080f] text-[#dce2ee]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-[#192338] bg-[#06080f]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-4">
          <a
            href="#studio"
            onClick={(e) => {
              e.preventDefault();
              setActiveNav('studio');
            }}
            className="text-2xl font-semibold tracking-wide text-[#C8A96B] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Infinity Fabricator
          </a>

          <nav className="hidden items-center gap-7 md:flex">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`border-b py-1 text-sm font-medium transition whitespace-nowrap shrink-0 ${
                  activeNav === item.id
                    ? 'border-[#C8A96B] text-[#f1f4fa]'
                    : 'border-transparent text-[#8fa0bc] hover:text-[#dce2ee]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={focusNewDesign}
            className="rounded-lg bg-[#C8A96B] px-4 py-2 text-xs font-semibold text-[#080c15] transition hover:bg-[#d8bc82] whitespace-nowrap shrink-0"
          >
            New Design
          </button>
        </div>

        {/* Mobile nav fallback */}
        <nav className="flex items-center gap-5 overflow-x-auto border-t border-[#141d30] px-6 py-2 md:hidden">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                activeNav === item.id ? 'text-[#C8A96B]' : 'text-[#8fa0bc]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-[1440px] px-6 py-8">
        {activeNav === 'studio' && (
          <div className="space-y-8">
            {/* Compact Hero + Idea Composer */}
            <section className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <h1
                    className="text-4xl font-semibold leading-tight tracking-tight text-[#f1f4fa] sm:text-5xl"
                    style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
                  >
                    AI That Builds the Physical World
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-[#98a8c2]">
                    Cloud Dynasty · Convert natural-language ideas into engineering specifications, interactive 3D CAD models, simulations, and robotic manufacturing plans.
                  </p>
                </div>

                {/* Engine Mode Segmented Control */}
                <div className="flex items-center gap-0.5 rounded-lg border border-[#1f2c48] bg-[#0b1120] p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEngineMode('parametric-core');
                      setError(null);
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                      engineMode === 'parametric-core'
                        ? 'bg-[#1a2640] text-[#f1f4fa]'
                        : 'text-[#8394b0] hover:text-[#dce2ee]'
                    }`}
                  >
                    Parametric Core
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEngineMode('gemini-ai');
                      setError(null);
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                      engineMode === 'gemini-ai'
                        ? 'bg-[#C8A96B] text-[#080c15]'
                        : 'text-[#8394b0] hover:text-[#dce2ee]'
                    }`}
                  >
                    {aiConfigured ? 'Gemini AI' : 'Gemini AI (Key Req.)'}
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleGenerate}
                className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-5"
              >
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <label htmlFor="idea-input" className="sr-only">
                      Describe what to build
                    </label>
                    <input
                      ref={ideaInputRef}
                      id="idea-input"
                      type="text"
                      value={idea}
                      onChange={(e) => setIdea(e.target.value)}
                      placeholder="Describe an object, dimensions, and material (e.g., Aluminum sensor bracket 80mm x 40mm)"
                      className="w-full rounded-lg border border-[#263657] bg-[#070b14] px-4 py-2.5 text-sm text-[#eef2f9] placeholder-[#657591] focus:border-[#C8A96B] focus:outline-none"
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <label htmlFor="title-input" className="sr-only">
                      Optional title
                    </label>
                    <input
                      id="title-input"
                      type="text"
                      value={designName}
                      onChange={(e) => setDesignName(e.target.value)}
                      placeholder="Optional design title"
                      className="w-full rounded-lg border border-[#263657] bg-[#070b14] px-4 py-2.5 text-sm text-[#eef2f9] placeholder-[#657591] focus:border-[#315D91] focus:outline-none"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-lg bg-[#C8A96B] px-5 py-2.5 text-sm font-semibold text-[#080c15] transition hover:bg-[#d8bc82] disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {submitting ? 'Generating...' : 'Generate Design'}
                    </button>
                  </div>
                </div>

                {/* Sample prompts */}
                <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#7888a3]">Examples:</span>
                  {demos.map((demo, idx) => (
                    <button
                      key={demo}
                      type="button"
                      onClick={() => {
                        setIdea(demo);
                        setError(null);
                      }}
                      className="rounded-md border border-[#1f2c48] bg-[#080d18] px-2.5 py-1 text-[#b5c2d9] transition hover:border-[#C8A96B] hover:text-white whitespace-nowrap shrink-0"
                    >
                      {['Phone Stand', 'Sensor Bracket', 'Gearbox Housing', 'Resin Pendant', 'IoT Enclosure'][idx] ?? `Demo ${idx + 1}`}
                    </button>
                  ))}
                </div>

                {error && (
                  <p className="mt-3 rounded-lg border border-red-500/35 bg-red-950/30 px-3.5 py-2 text-xs text-red-300">
                    {error}
                  </p>
                )}
              </form>
            </section>

            {/* Primary 3D CAD Viewport */}
            {loading ? (
              <div className="flex h-[560px] items-center justify-center rounded-xl border border-[#1f2c48] bg-[#080d18] text-sm text-[#8fa0bc]">
                Initializing CAD Studio...
              </div>
            ) : !selected ? (
              <div className="flex h-[420px] items-center justify-center rounded-xl border border-[#1f2c48] bg-[#080d18] text-sm text-[#8fa0bc]">
                Enter an idea above to generate your first 3D fabrication package.
              </div>
            ) : (
              <>
                <CadViewport
                  result={selected}
                  selectedComponentIndex={selectedComponentIndex}
                  onSelectComponent={setSelectedComponentIndex}
                />

                {/* Unboxed Key Specifications Strip */}
                <div className="grid grid-cols-2 gap-6 border-y border-[#1b273e] py-5 sm:grid-cols-3 lg:grid-cols-6">
                  <div>
                    <p className="text-xs text-[#8394b0]">Primary Material</p>
                    <p className="mt-1 text-base font-medium text-[#f1f4fa]">{primaryMaterial}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#8394b0]">Complexity</p>
                    <p className="mt-1 text-base font-medium capitalize text-[#f1f4fa]">
                      {selected.design.complexity}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#8394b0]">Components</p>
                    <p
                      className="mt-1 text-base font-medium text-[#f1f4fa] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {selected.design.components.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#8394b0]">Est. Total Cost</p>
                    <p
                      className="mt-1 text-base font-medium text-[#C8A96B] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      ${selected.plan.estimated_total_cost_usd.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#8394b0]">Est. Build Time</p>
                    <p
                      className="mt-1 text-base font-medium text-[#f1f4fa] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {selected.plan.estimated_total_time_hours.toFixed(1)} h
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#8394b0]">Integrity Score</p>
                    <p
                      className="mt-1 text-base font-medium text-[#f1f4fa] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {selected.simulation.structural_integrity_score.toFixed(2)} / 1.00
                    </p>
                  </div>
                </div>

                {/* Interactive Component Breakdown + Quick Switcher */}
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                  <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6 lg:col-span-8">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="text-base font-semibold text-[#f1f4fa]">
                        Assembly Components
                      </h2>
                      <p className="text-xs text-[#8394b0]">
                        Select a row to highlight the part in the 3D viewport
                      </p>
                    </div>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-[#1c2840] text-xs text-[#8394b0]">
                          <tr>
                            <th className="py-2.5 pr-4 font-medium">Order</th>
                            <th className="py-2.5 pr-4 font-medium">Component</th>
                            <th className="py-2.5 pr-4 font-medium">Material</th>
                            <th className="py-2.5 pr-4 font-medium">Process</th>
                            <th className="py-2.5 pr-4 font-medium text-right">Size (mm)</th>
                            <th className="py-2.5 font-medium text-right">Qty</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#162034]">
                          {selected.design.components.map((comp, idx) => {
                            const isSel = selectedComponentIndex === idx;
                            return (
                              <tr
                                key={`${comp.name}-${idx}`}
                                onClick={() => setSelectedComponentIndex(isSel ? null : idx)}
                                className={`cursor-pointer transition ${
                                  isSel ? 'bg-[#17223a]' : 'hover:bg-[#10182b]'
                                }`}
                              >
                                <td
                                  className="py-3 pr-4 text-xs text-[#C8A96B] tabular-nums"
                                  style={{ fontFamily: 'var(--font-mono)' }}
                                >
                                  {comp.assembly_order}
                                </td>
                                <td className="py-3 pr-4">
                                  <p className="font-medium text-[#f1f4fa]">{comp.name}</p>
                                  <p className="mt-0.5 text-xs text-[#8394b0]">{comp.description}</p>
                                </td>
                                <td className="py-3 pr-4 text-[#dce2ee]">{comp.material}</td>
                                <td className="py-3 pr-4 text-[#a8b6cc]">{comp.process}</td>
                                <td
                                  className="py-3 pr-4 text-right text-xs text-[#b7c5dc] tabular-nums"
                                  style={{ fontFamily: 'var(--font-mono)' }}
                                >
                                  {formatDims(comp.dimensions_mm)}
                                </td>
                                <td
                                  className="py-3 text-right text-[#f1f4fa] tabular-nums"
                                  style={{ fontFamily: 'var(--font-mono)' }}
                                >
                                  {comp.quantity}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Quick Recent Designs Switcher */}
                  <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6 lg:col-span-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="text-base font-semibold text-[#f1f4fa]">Recent Designs</h2>
                      <button
                        type="button"
                        onClick={() => setActiveNav('library')}
                        className="text-xs text-[#C8A96B] hover:underline"
                      >
                        View all
                      </button>
                    </div>
                    <ul className="mt-4 divide-y divide-[#162034]">
                      {history.slice(0, 5).map((item) => {
                        const active = item.design.design_id === selected.design.design_id;
                        return (
                          <li key={item.design.design_id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(item.design.design_id);
                                setSelectedComponentIndex(null);
                              }}
                              className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:text-white"
                            >
                              <div className="min-w-0">
                                <p
                                  className={`truncate text-sm font-medium ${
                                    active ? 'text-[#C8A96B]' : 'text-[#dce2ee]'
                                  }`}
                                >
                                  {item.design.title}
                                </p>
                                <p className="mt-0.5 text-xs text-[#7f8fa8]">
                                  {item.design.components[0]?.material ?? 'PLA'} ·{' '}
                                  {item.design.components.length} parts
                                </p>
                              </div>
                              <span
                                className="text-xs text-[#98a8c2] tabular-nums shrink-0"
                                style={{ fontFamily: 'var(--font-mono)' }}
                              >
                                ${item.plan.estimated_total_cost_usd.toFixed(2)}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {activeNav === 'simulation' && selected && <SimulationView result={selected} />}

        {activeNav === 'manufacturing' && selected && (
          <ManufacturingView result={selected} onExport={handleExport} />
        )}

        {activeNav === 'library' && (
          <LibraryView
            history={history}
            activeId={selected?.design.design_id ?? null}
            onOpenDesign={(id) => {
              setSelectedId(id);
              setSelectedComponentIndex(null);
              setActiveNav('studio');
            }}
            onDelete={(id) => void handleDelete(id)}
          />
        )}
      </main>

      <footer className="mt-16 border-t border-[#162034] py-8">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-[#7c8ca6]">
          <p>Cloud Dynasty — Infinity Fabricator · Beyond Boundaries. Beyond Time.</p>
          <p>
            Prototype generative design system. Obtain professional engineering review before physical production.
          </p>
        </div>
      </footer>
    </div>
  );
}
