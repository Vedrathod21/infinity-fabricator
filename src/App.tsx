import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { MaterialType } from './lib/models.ts';
import type { FabricationResult } from './lib/models.ts';
import { MATERIAL_DATABASE } from './lib/materialDatabase.ts';
import type { MaterialProfile } from './lib/materialDatabase.ts';
import { analyzeRequirements } from './lib/requirements.ts';
import { applyOptimizationVariant } from './lib/optimizer.ts';
import type { OptimizationAlternative } from './lib/optimizer.ts';
import type { ExportFormat } from './components/ManufacturingView.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import {
  CelestialScrollProgress,
  CloudDynastyEmblem,
  DynastyArchitectureSection,
} from './components/CloudDynastyBrand.tsx';
import { formatDimensions } from './lib/units.ts';
import type { UnitSystem } from './lib/units.ts';
import { CAD_TEMPLATES } from './lib/cadTemplates.ts';

const CadViewport = lazy(() => import('./components/CadViewport.tsx'));
const SimulationView = lazy(() => import('./components/SimulationView.tsx'));
const MaterialsView = lazy(() => import('./components/MaterialsView.tsx'));
const ManufacturingView = lazy(() => import('./components/ManufacturingView.tsx'));
const LibraryView = lazy(() => import('./components/LibraryView.tsx'));

type NavSection = 'studio' | 'simulation' | 'materials' | 'manufacturing' | 'library';
type EngineMode = 'gemini-ai' | 'parametric-core';

const STORAGE_KEY = 'infinity_fabricator_projects_v3';
const CUSTOM_MAT_KEY = 'infinity_fabricator_custom_mats_v1';

function formatDims(dims: Record<string, number>): string {
  return Object.entries(dims)
    .map(([k, v]) => `${Number(v).toFixed(0)}${k === 'diameter' ? 'Ø' : ''}`)
    .join(' × ');
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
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
  const [customMaterials, setCustomMaterials] = useState<MaterialProfile[]>(() =>
    loadJson<MaterialProfile[]>(CUSTOM_MAT_KEY, []),
  );
  const [demos, setDemos] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedComponentIndex, setSelectedComponentIndex] = useState<number | null>(null);
  const [showParamEditor, setShowParamEditor] = useState(false);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [undoStack, setUndoStack] = useState<FabricationResult[]>([]);
  const [redoStack, setRedoStack] = useState<FabricationResult[]>([]);
  const [refineText, setRefineText] = useState('');
  const [refineNote, setRefineNote] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ideaInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [verRes, histRes, demoRes] = await Promise.all([
          fetch('/api/v1/version'),
          fetch('/api/v1/history'),
          fetch('/api/v1/demos'),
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
        if (hasAi) setEngineMode('gemini-ai');

        const savedLocal = loadJson<FabricationResult[]>(STORAGE_KEY, []);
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

  const allMaterials = useMemo(
    () => [...customMaterials, ...MATERIAL_DATABASE],
    [customMaterials],
  );

  const reqAnalysis = useMemo(
    () => (idea.trim().length > 6 ? analyzeRequirements(idea) : null),
    [idea],
  );

  const selected =
    history.find((item) => item.design.design_id === selectedId) ?? history[0] ?? null;

  function persistProjects(next: FabricationResult[]) {
    saveJson(STORAGE_KEY, next.slice(0, 40));
  }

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
      const endpoint = engineMode === 'gemini-ai' ? '/api/v1/fabricate/ai' : '/api/v1/fabricate';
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
        persistProjects(next);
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

  function updateSelectedParam(patch: {
    length?: number;
    width?: number;
    height?: number;
    wall?: number;
    material?: string;
  }) {
    if (!selected) return;
    setUndoStack((s) => [...s.slice(-14), selected]);
    setRedoStack([]);
    setHistory((prev) => {
      const next = prev.map((item) => {
        if (item.design.design_id !== selected.design.design_id) return item;
        const oldL = item.design.overall_dimensions_mm.length ?? 100;
        const oldW = item.design.overall_dimensions_mm.width ?? 80;
        const oldH = item.design.overall_dimensions_mm.height ?? 40;
        const newL = patch.length ?? oldL;
        const newW = patch.width ?? oldW;
        const newH = patch.height ?? oldH;
        const sx = newL / Math.max(1, oldL);
        const sz = newW / Math.max(1, oldW);
        const sy = newH / Math.max(1, oldH);

        return {
          ...item,
          design: {
            ...item.design,
            overall_dimensions_mm: { length: newL, width: newW, height: newH },
            components: item.design.components.map((c) => {
              const nextDims = { ...c.dimensions_mm };
              if ('length' in nextDims) nextDims.length = Number((nextDims.length * sx).toFixed(1));
              if ('width' in nextDims) nextDims.width = Number((nextDims.width * sz).toFixed(1));
              if ('height' in nextDims) nextDims.height = Number((nextDims.height * sy).toFixed(1));
              if ('diameter' in nextDims) nextDims.diameter = Number((nextDims.diameter * ((sx + sz) / 2)).toFixed(1));
              return {
                ...c,
                material: (patch.material as MaterialType) ?? c.material,
                dimensions_mm: nextDims,
                cad: c.cad
                  ? {
                      ...c.cad,
                      wall_thickness_mm:
                        patch.wall !== undefined ? patch.wall : c.cad.wall_thickness_mm,
                    }
                  : undefined,
              };
            }),
          },
        };
      });
      persistProjects(next);
      return next;
    });
  }

  function handleUndoParam() {
    if (!selected || undoStack.length === 0) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-14), selected]);
    setHistory((prev) => {
      const next = prev.map((item) =>
        item.design.design_id === prevSnapshot.design.design_id ? prevSnapshot : item,
      );
      persistProjects(next);
      return next;
    });
  }

  function handleRedoParam() {
    if (!selected || redoStack.length === 0) return;
    const nextSnapshot = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-14), selected]);
    setHistory((prev) => {
      const next = prev.map((item) =>
        item.design.design_id === nextSnapshot.design.design_id ? nextSnapshot : item,
      );
      persistProjects(next);
      return next;
    });
  }

  function handleApplyOptimization(variant: OptimizationAlternative) {
    if (!selected) return;
    const optimized = applyOptimizationVariant(selected, variant);
    setHistory((prev) => {
      const next = [optimized, ...prev];
      persistProjects(next);
      return next;
    });
    setSelectedId(optimized.design.design_id);
    setSelectedComponentIndex(null);
    setActiveNav('studio');
  }

  function handleDuplicate(item: FabricationResult) {
    const dupId = `${item.design.design_id.slice(0, 5)}c${Math.floor(Math.random() * 90 + 10)}`;
    const now = new Date().toISOString().replace(/Z$/, '');
    const copy: FabricationResult = {
      ...item,
      result_id: dupId,
      generated_at: now,
      design: {
        ...item.design,
        design_id: dupId,
        title: `${item.design.title} (Copy)`,
        created_at: now,
      },
      plan: { ...item.plan, design_id: dupId },
    };
    setHistory((prev) => {
      const next = [copy, ...prev];
      persistProjects(next);
      return next;
    });
  }

  function handleImportBundle(items: FabricationResult[]) {
    setHistory((prev) => {
      const existing = new Set(prev.map((p) => p.design.design_id));
      const fresh = items.filter((i) => i.design?.design_id && !existing.has(i.design.design_id));
      const next = [...fresh, ...prev];
      persistProjects(next);
      if (fresh[0]) setSelectedId(fresh[0].design.design_id);
      return next;
    });
  }

  async function handleAddCustomMaterial(
    mat: Omit<MaterialProfile, 'id' | 'compatible_processes' | 'data_source' | 'uncertainty_note' | 'is_custom'>,
  ) {
    try {
      const res = await fetch('/api/v1/materials/custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mat),
      });
      if (res.ok) {
        const data = (await res.json()) as { material: MaterialProfile };
        setCustomMaterials((prev) => {
          const next = [data.material, ...prev];
          saveJson(CUSTOM_MAT_KEY, next);
          return next;
        });
      }
    } catch {
      const localMat: MaterialProfile = {
        ...mat,
        id: mat.name,
        compatible_processes: [],
        data_source: 'User-entered datasheet',
        uncertainty_note: 'Verify properties with physical test coupons.',
        is_custom: true,
      };
      setCustomMaterials((prev) => {
        const next = [localMat, ...prev];
        saveJson(CUSTOM_MAT_KEY, next);
        return next;
      });
    }
  }

  async function handleDelete(id: string) {
    try {
      await fetch(`/api/v1/history/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch {
      // Remove locally even if missing on server
    }
    setHistory((prev) => {
      const next = prev.filter((item) => item.design.design_id !== id);
      persistProjects(next);
      if (selectedId === id) {
        setSelectedId(next[0]?.design.design_id ?? null);
        setSelectedComponentIndex(null);
      }
      return next;
    });
  }

  async function handleExport(item: FabricationResult, format: ExportFormat) {
    try {
      const res = await fetch(`/api/v1/export/${format}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      if (!res.ok) {
        throw new Error(`Export failed (${res.status}).`);
      }
      const blob = await res.blob();
      const ext = format === 'md' ? 'md' : format === 'txt' ? 'txt' : format === 'cadquery' ? 'py' : format;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${item.design.design_id}_${format === 'pdf' || format === 'docx' ? 'report' : format === 'xlsx' ? 'workbook' : format === 'csv' ? 'bom' : format === 'dxf' ? 'drawing' : format === 'svg' ? 'blueprint' : format === 'gcode' ? 'toolpath' : format === 'scad' ? 'parametric' : format === 'cadquery' ? 'cadquery' : format === 'zip' ? 'engineering_bundle' : 'package'}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export file.');
    }
  }

  async function handleRefine(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !refineText.trim()) return;
    setError(null);
    setRefineNote(null);
    try {
      const res = await fetch('/api/v1/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ result: selected, instruction: refineText.trim() }),
      });
      const data = (await res.json()) as { result?: FabricationResult; changes?: string[]; error?: string };
      if (!res.ok || !data.result) {
        throw new Error(data.error || 'Unable to refine design.');
      }
      const nextRev = data.result;
      setHistory((prev) => {
        const next = [nextRev, ...prev];
        persistProjects(next);
        return next;
      });
      setSelectedId(nextRev.design.design_id);
      setRefineNote(data.changes?.join(' ') ?? 'Created new refined revision.');
      setRefineText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refine design.');
    }
  }

  const navItems: Array<{ id: NavSection; label: string }> = [
    { id: 'studio', label: 'CAD Studio' },
    { id: 'simulation', label: 'Simulation' },
    { id: 'materials', label: 'Materials' },
    { id: 'manufacturing', label: 'Manufacturing' },
    { id: 'library', label: 'Library' },
  ];

  const primaryMaterial = selected?.design.components[0]?.material ?? 'PLA';
  const curWall = selected?.design.components[0]?.cad?.wall_thickness_mm ?? 3.2;

  return (
    <div className="min-h-screen text-[#D9E0E8]">
      <CelestialScrollProgress />

      {/* Strict 3-Zone Transparent Midnight Glass Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#252F3D]/85 bg-[#030509]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-3.5">
          <a
            href="#studio"
            onClick={(e) => {
              e.preventDefault();
              setActiveNav('studio');
            }}
            className="inline-flex items-center gap-2.5 text-2xl font-semibold tracking-wide text-[#F4F3EF] transition hover:text-[#C8A96B] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--cd-heading)' }}
          >
            <CloudDynastyEmblem className="h-7 w-7 shrink-0" />
            Infinity Fabricator
          </a>

          <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={activeNav === item.id ? 'page' : undefined}
                onClick={() => setActiveNav(item.id)}
                className={`cd-nav-link py-1 text-sm font-medium transition whitespace-nowrap shrink-0 ${
                  activeNav === item.id
                    ? 'text-[#F4F3EF]'
                    : 'text-[#929CAB] hover:text-[#D9E0E8]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={focusNewDesign}
            className="cd-btn-metallic rounded-[12px] px-4 py-2 text-xs font-semibold tracking-wide whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--cd-nav)' }}
          >
            New Design
          </button>
        </div>

        <nav aria-label="Mobile navigation" className="flex items-center gap-5 overflow-x-auto border-t border-[#252F3D]/60 px-6 py-2 md:hidden">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={activeNav === item.id ? 'page' : undefined}
              onClick={() => setActiveNav(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                activeNav === item.id ? 'text-[#C8A96B]' : 'text-[#929CAB]'
              }`}
              style={{ fontFamily: 'var(--cd-nav)' }}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-[1440px] px-6 py-8">
        {activeNav === 'studio' && (
          <div className="cd-reveal space-y-8">
            <section className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <p
                    className="text-xs tracking-[0.2em] text-[#AAB7C8]"
                    style={{ fontFamily: 'var(--cd-label)' }}
                  >
                    Cloud Dynasty · Infinity Fabricator
                  </p>
                  <h1
                    className="mt-2 text-4xl font-semibold leading-tight tracking-tight text-[#F4F3EF] sm:text-5xl"
                    style={{ fontFamily: 'var(--cd-heading)', textWrap: 'balance' }}
                  >
                    AI That Builds the Physical World
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-[#929CAB]">
                    <span
                      className="italic text-[#C8A96B]"
                      style={{ fontFamily: 'var(--cd-display)', fontSize: '1.08rem' }}
                    >
                      Beyond Boundaries. Beyond Time.
                    </span>{' '}
                    From natural language to parametric CAD, analytical engineering checks, material intelligence, and manufacturing plans.
                  </p>
                </div>

                <div className="flex items-center gap-0.5 rounded-[12px] border border-[#252F3D] bg-[#080F1D] p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEngineMode('parametric-core');
                      setError(null);
                    }}
                    className={`rounded-[9px] px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                      engineMode === 'parametric-core'
                        ? 'bg-[#101827] text-[#F4F3EF] border border-[#252F3D]'
                        : 'text-[#929CAB] hover:text-[#D9E0E8]'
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
                    className={`rounded-[9px] px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                      engineMode === 'gemini-ai'
                        ? 'bg-[#C8A96B] text-[#030509]'
                        : 'text-[#929CAB] hover:text-[#D9E0E8]'
                    }`}
                  >
                    {aiConfigured ? 'Gemini AI' : 'Gemini AI (Key Req.)'}
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleGenerate}
                className="cd-card p-5"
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
                      placeholder="Describe an object, dimensions, material, environment, and load..."
                      className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509]/90 px-4 py-2.5 text-sm text-[#F4F3EF] placeholder-[#929CAB]/75 focus:border-[#C8A96B] focus:outline-none"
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
                      className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509]/90 px-4 py-2.5 text-sm text-[#F4F3EF] placeholder-[#929CAB]/75 focus:border-[#315D91] focus:outline-none"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-[10px] bg-[#C8A96B] px-5 py-2.5 text-sm font-semibold text-[#030509] transition hover:bg-[#d8bc82] disabled:opacity-60 whitespace-nowrap shrink-0"
                      style={{ fontFamily: 'var(--cd-nav)' }}
                    >
                      {submitting ? 'Generating...' : 'Generate Design'}
                    </button>
                  </div>
                </div>

                {/* Clarification questions surfaced automatically when key specs are missing */}
                {reqAnalysis && reqAnalysis.clarification_questions.length > 0 && (
                  <div className="mt-3 rounded-lg border border-[#233252] bg-[#080d18] px-4 py-2.5 text-xs text-[#98a8c2]">
                    <span className="font-medium text-[#C8A96B]">
                      Spec completeness {reqAnalysis.completeness_pct}% ({reqAnalysis.detected_language_hint}):
                    </span>{' '}
                    {reqAnalysis.clarification_questions[0]}
                  </div>
                )}

                <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#929CAB]">Templates:</span>
                  {CAD_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setIdea(tpl.idea);
                        setDesignName(tpl.title);
                        setError(null);
                      }}
                      className="rounded-[10px] border border-[#252F3D] bg-[#080F1D] px-2.5 py-1 text-[#C8A96B] transition hover:border-[#C8A96B] hover:text-[#F4F3EF] whitespace-nowrap shrink-0"
                    >
                      {tpl.label}
                    </button>
                  ))}
                  <span className="ml-2 text-[#929CAB]">Demos:</span>
                  {demos.map((demo, idx) => (
                    <button
                      key={demo}
                      type="button"
                      onClick={() => {
                        setIdea(demo);
                        setDesignName('');
                        setError(null);
                      }}
                      className="rounded-[10px] border border-[#252F3D] bg-[#030509]/80 px-2.5 py-1 text-[#AAB7C8] transition hover:border-[#AAB7C8] hover:text-[#F4F3EF] whitespace-nowrap shrink-0"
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
                <ErrorBoundary fallbackTitle="3D CAD Viewport encountered an error">
                  <Suspense
                    fallback={
                      <div className="flex h-[560px] items-center justify-center rounded-xl border border-[#1f2c48] bg-[#060912] text-sm text-[#8fa0bc]">
                        Loading 3D viewport...
                      </div>
                    }
                  >
                    <CadViewport
                      result={selected}
                      selectedComponentIndex={selectedComponentIndex}
                      onSelectComponent={setSelectedComponentIndex}
                      unitSystem={unitSystem}
                    />
                  </Suspense>
                </ErrorBoundary>

                {/* Key Metrics Strip + Live Parameter Editor Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-6 border-y border-[#1b273e] py-5">
                  <div className="grid flex-1 grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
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
                      <p className="mt-1 text-base font-medium text-[#f1f4fa] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                        {selected.design.components.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#8394b0]">Est. Total Cost</p>
                      <p className="mt-1 text-base font-medium text-[#C8A96B] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                        ${selected.plan.estimated_total_cost_usd.toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#8394b0]">Est. Build Time</p>
                      <p className="mt-1 text-base font-medium text-[#f1f4fa] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                        {selected.plan.estimated_total_time_hours.toFixed(1)} h
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#8394b0]">Safety Margin</p>
                      <p className="mt-1 text-base font-medium text-[#f1f4fa] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                        {(selected.simulation.safety_factor ?? 1.8).toFixed(2)}× FoS
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex items-center gap-0.5 rounded-md border border-[#1f2c48] bg-[#0b1120] p-0.5 text-[11px]">
                      {(['metric', 'imperial'] as UnitSystem[]).map((sys) => (
                        <button
                          key={sys}
                          type="button"
                          onClick={() => setUnitSystem(sys)}
                          className={`rounded px-2 py-1 font-medium transition ${
                            unitSystem === sys
                              ? 'bg-[#1a2640] text-[#C8A96B]'
                              : 'text-[#8394b0] hover:text-white'
                          }`}
                        >
                          {sys === 'metric' ? 'mm / g' : 'in / oz'}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowParamEditor((v) => !v)}
                      className="rounded-lg border border-[#2a3b5e] bg-[#0f172a] px-4 py-2 text-xs font-medium text-[#dce2ee] transition hover:border-[#C8A96B] whitespace-nowrap shrink-0"
                    >
                      {showParamEditor ? 'Hide Parameters' : 'Edit CAD Parameters'}
                    </button>
                  </div>
                </div>
                {selected && (
                  <p className="text-right text-[11px] text-[#7f8fa8] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                    Overall Envelope: {formatDimensions(selected.design.overall_dimensions_mm.length ?? 100, selected.design.overall_dimensions_mm.width ?? 80, selected.design.overall_dimensions_mm.height ?? 40, unitSystem)}
                  </p>
                )}

                {/* Live Parametric CAD Editor */}
                {showParamEditor && (
                  <section className="grid grid-cols-1 gap-4 rounded-xl border border-[#263657] bg-[#0b1120] p-5 sm:grid-cols-2 lg:grid-cols-5">
                    <label className="text-xs text-[#98a8c2]">
                      Length ({(selected.design.overall_dimensions_mm.length ?? 100).toFixed(0)} mm)
                      <input
                        type="range"
                        min={30}
                        max={300}
                        value={selected.design.overall_dimensions_mm.length ?? 100}
                        onChange={(e) => updateSelectedParam({ length: Number(e.target.value) })}
                        className="mt-2 block w-full accent-[#C8A96B]"
                      />
                    </label>
                    <label className="text-xs text-[#98a8c2]">
                      Width ({(selected.design.overall_dimensions_mm.width ?? 80).toFixed(0)} mm)
                      <input
                        type="range"
                        min={25}
                        max={260}
                        value={selected.design.overall_dimensions_mm.width ?? 80}
                        onChange={(e) => updateSelectedParam({ width: Number(e.target.value) })}
                        className="mt-2 block w-full accent-[#C8A96B]"
                      />
                    </label>
                    <label className="text-xs text-[#98a8c2]">
                      Height ({(selected.design.overall_dimensions_mm.height ?? 40).toFixed(0)} mm)
                      <input
                        type="range"
                        min={8}
                        max={180}
                        value={selected.design.overall_dimensions_mm.height ?? 40}
                        onChange={(e) => updateSelectedParam({ height: Number(e.target.value) })}
                        className="mt-2 block w-full accent-[#C8A96B]"
                      />
                    </label>
                    <label className="text-xs text-[#98a8c2]">
                      Wall ({curWall.toFixed(1)} mm)
                      <input
                        type="range"
                        min={1.2}
                        max={10}
                        step={0.2}
                        value={curWall}
                        onChange={(e) => updateSelectedParam({ wall: Number(e.target.value) })}
                        className="mt-2 block w-full accent-[#C8A96B]"
                      />
                    </label>
                    <label className="text-xs text-[#98a8c2]">
                      Primary Material
                      <select
                        value={primaryMaterial}
                        onChange={(e) => updateSelectedParam({ material: e.target.value })}
                        className="mt-1.5 block w-full rounded-md border border-[#263657] bg-[#070b14] px-2.5 py-1.5 text-xs text-white focus:border-[#C8A96B] focus:outline-none"
                      >
                        {Object.values(MaterialType).map((mat) => (
                          <option key={mat} value={mat}>
                            {mat}
                          </option>
                        ))}
                      </select>
                    </label>
                    <form onSubmit={(e) => void handleRefine(e)} className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-2 border-t border-[#1c2840] pt-4">
                      <input
                        type="text"
                        aria-label="Refine active design instruction"
                        value={refineText}
                        onChange={(e) => setRefineText(e.target.value)}
                        placeholder='Refine active design, e.g. "20% wider in Aluminum, walls 4.5mm"'
                        className="flex-1 min-w-[220px] rounded-md border border-[#263657] bg-[#070b14] px-3 py-1.5 text-xs text-[#eef2f9] placeholder-[#657591] focus:border-[#C8A96B] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-md border border-[#C8A96B]/60 bg-[#C8A96B]/15 px-3.5 py-1.5 text-xs font-semibold text-[#e6cc96] transition hover:bg-[#C8A96B] hover:text-[#080c15] whitespace-nowrap shrink-0"
                      >
                        Refine Revision
                      </button>
                      <button
                        type="button"
                        disabled={undoStack.length === 0}
                        onClick={handleUndoParam}
                        className="rounded-md border border-[#263657] bg-[#0f172a] px-2.5 py-1.5 text-xs text-[#dce2ee] hover:border-[#C8A96B] disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        Undo ({undoStack.length})
                      </button>
                      <button
                        type="button"
                        disabled={redoStack.length === 0}
                        onClick={handleRedoParam}
                        className="rounded-md border border-[#263657] bg-[#0f172a] px-2.5 py-1.5 text-xs text-[#dce2ee] hover:border-[#C8A96B] disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        Redo ({redoStack.length})
                      </button>
                      {refineNote && (
                        <p className="w-full text-[11px] text-[#98a8c2]">{refineNote}</p>
                      )}
                    </form>
                  </section>
                )}

                {/* Component Breakdown + Recent Designs */}
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                  <div className="cd-card p-6 lg:col-span-8">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2
                        className="text-xl font-semibold text-[#F4F3EF]"
                        style={{ fontFamily: 'var(--cd-heading)' }}
                      >
                        Assembly Components
                      </h2>
                      <p className="text-xs text-[#929CAB]">
                        Select a row to highlight the part in the 3D viewport
                      </p>
                    </div>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-[#252F3D] text-xs text-[#929CAB]">
                          <tr>
                            <th className="py-2.5 pr-4 font-medium">Order</th>
                            <th className="py-2.5 pr-4 font-medium">Component</th>
                            <th className="py-2.5 pr-4 font-medium">Material</th>
                            <th className="py-2.5 pr-4 font-medium">Process</th>
                            <th className="py-2.5 pr-4 font-medium text-right">Size (mm)</th>
                            <th className="py-2.5 font-medium text-right">Qty</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#252F3D]/55">
                          {selected.design.components.map((comp, idx) => {
                            const isSel = selectedComponentIndex === idx;
                            return (
                              <tr
                                key={`${comp.name}-${idx}`}
                                tabIndex={0}
                                aria-selected={isSel}
                                onClick={() => setSelectedComponentIndex(isSel ? null : idx)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setSelectedComponentIndex(isSel ? null : idx);
                                  }
                                }}
                                className={`cursor-pointer transition focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#C8A96B] ${
                                  isSel ? 'bg-[#101827]' : 'hover:bg-[#101827]/70'
                                }`}
                              >
                                <td className="py-3 pr-4 text-xs text-[#C8A96B] tabular-nums" style={{ fontFamily: 'var(--cd-label)' }}>
                                  {comp.assembly_order}
                                </td>
                                <td className="py-3 pr-4">
                                  <p className="font-medium text-[#F4F3EF]">{comp.name}</p>
                                  <p className="mt-0.5 text-xs text-[#929CAB]">{comp.description}</p>
                                </td>
                                <td className="py-3 pr-4 text-[#D9E0E8]">{comp.material}</td>
                                <td className="py-3 pr-4 text-[#AAB7C8]">{comp.process}</td>
                                <td className="py-3 pr-4 text-right text-xs text-[#D9E0E8] tabular-nums" style={{ fontFamily: 'var(--cd-label)' }}>
                                  {formatDims(comp.dimensions_mm)}
                                </td>
                                <td className="py-3 text-right text-[#F4F3EF] tabular-nums" style={{ fontFamily: 'var(--cd-label)' }}>
                                  {comp.quantity}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="cd-card p-6 lg:col-span-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2
                        className="text-xl font-semibold text-[#F4F3EF]"
                        style={{ fontFamily: 'var(--cd-heading)' }}
                      >
                        Recent Designs
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveNav('library')}
                        className="text-xs text-[#C8A96B] hover:underline"
                      >
                        View all
                      </button>
                    </div>
                    <ul className="mt-4 divide-y divide-[#252F3D]/55">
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
                              className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:text-[#F4F3EF]"
                            >
                              <div className="min-w-0">
                                <p className={`truncate text-sm font-medium ${active ? 'text-[#C8A96B]' : 'text-[#D9E0E8]'}`}>
                                  {item.design.title}
                                </p>
                                <p className="mt-0.5 text-xs text-[#929CAB]">
                                  {item.design.components[0]?.material ?? 'PLA'} · {item.design.components.length} parts
                                </p>
                              </div>
                              <span className="text-xs text-[#AAB7C8] tabular-nums shrink-0" style={{ fontFamily: 'var(--cd-label)' }}>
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

            <DynastyArchitectureSection
              onNavigate={(section) => setActiveNav(section)}
              onFocusPrompt={focusNewDesign}
            />
          </div>
        )}

        {activeNav !== 'studio' && (
          <ErrorBoundary>
            <Suspense
              fallback={
                <div className="cd-card flex min-h-[320px] items-center justify-center text-sm text-[#929CAB]">
                  Loading workspace view...
                </div>
              }
            >
              <div className="cd-reveal">
                {activeNav === 'simulation' && selected && (
                  <SimulationView
                    result={selected}
                    customMaterials={customMaterials}
                    unitSystem={unitSystem}
                    onApplyOptimization={handleApplyOptimization}
                  />
                )}

                {activeNav === 'materials' && (
                  <MaterialsView
                    materials={allMaterials}
                    onAddCustomMaterial={handleAddCustomMaterial}
                  />
                )}

                {activeNav === 'manufacturing' && selected && (
                  <ManufacturingView
                    result={selected}
                    customMaterials={customMaterials}
                    aiConfigured={aiConfigured}
                    onExport={(item, format) => void handleExport(item, format)}
                    onLaunchStarter={(starterIdea) => {
                      setIdea(starterIdea);
                      setActiveNav('studio');
                    }}
                  />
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
                    onDuplicate={handleDuplicate}
                    onDelete={(id) => void handleDelete(id)}
                    onImportBundle={handleImportBundle}
                  />
                )}
              </div>
            </Suspense>
          </ErrorBoundary>
        )}
      </main>

      {/* Monumental Cloud Dynasty Footer */}
      <footer className="mt-24 border-t border-[#252F3D] bg-[#030509] py-14">
        <div className="mx-auto max-w-[1440px] px-6">
          <div className="flex flex-col items-start justify-between gap-8 border-b border-[#252F3D]/70 pb-10 lg:flex-row lg:items-end">
            <div>
              <div className="flex items-center gap-3">
                <CloudDynastyEmblem className="h-9 w-9 shrink-0" />
                <p
                  className="text-xs tracking-[0.22em] text-[#AAB7C8]"
                  style={{ fontFamily: 'var(--cd-label)' }}
                >
                  The Dynasty Manifesto
                </p>
              </div>
              <p
                className="mt-4 text-4xl font-semibold tracking-[0.14em] text-[#F4F3EF] sm:text-6xl"
                style={{ fontFamily: 'var(--cd-heading)' }}
              >
                CLOUD DYNASTY
              </p>
              <p
                className="mt-2 text-xl italic text-[#C8A96B]"
                style={{ fontFamily: 'var(--cd-display)' }}
              >
                Beyond Boundaries. Beyond Time.
              </p>
            </div>

            <div className="max-w-md space-y-2 text-xs text-[#929CAB] lg:text-right">
              <p
                className="tracking-[0.14em] text-[#D9E0E8]"
                style={{ fontFamily: 'var(--cd-label)' }}
              >
                Built on Vision · United by Purpose · Defined by Infinity
              </p>
              <p className="leading-relaxed">
                An Empire of Infinite Possibilities. Born Beyond the Ordinary.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#929CAB]">
            <p>Infinity Fabricator — A Cloud Dynasty Engineering Ecosystem</p>
            <p>
              Prototype engineering platform. Obtain certified engineering review prior to physical production.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
