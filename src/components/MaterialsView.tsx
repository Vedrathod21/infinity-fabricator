import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  costPerStrengthUnit,
  recommendMaterials,
  specificStrength,
} from '../lib/materialDatabase.ts';
import type { MaterialProfile } from '../lib/materialDatabase.ts';

interface MaterialsViewProps {
  materials: MaterialProfile[];
  onAddCustomMaterial: (mat: Omit<MaterialProfile, 'id' | 'compatible_processes' | 'data_source' | 'uncertainty_note' | 'is_custom'>) => Promise<void>;
}

export default function MaterialsView({ materials, onAddCustomMaterial }: MaterialsViewProps) {
  const [category, setCategory] = useState<string>('all');
  const [compareIds, setCompareIds] = useState<string[]>(['PLA', 'PETG', 'Aluminum']);
  const [minYield, setMinYield] = useState(40);
  const [maxTemp, setMaxTemp] = useState(60);
  const [outdoor, setOutdoor] = useState(false);
  const [lightweight, setLightweight] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newDensity, setNewDensity] = useState('1.28');
  const [newYield, setNewYield] = useState('62');
  const [newModulus, setNewModulus] = useState('3.4');
  const [newTemp, setNewTemp] = useState('95');
  const [newCost, setNewCost] = useState('52');

  const categories = ['all', 'polymer', 'engineering_plastic', 'elastomer', 'resin', 'composite', 'metal', 'natural', 'custom'];

  const filtered = useMemo(() => {
    if (category === 'all') return materials;
    return materials.filter((m) => m.category === category);
  }, [materials, category]);

  const compared = useMemo(
    () => materials.filter((m) => compareIds.includes(m.id)).slice(0, 3),
    [materials, compareIds],
  );

  const recs = useMemo(
    () =>
      recommendMaterials({
        minYieldMpa: minYield,
        maxTempC: maxTemp,
        outdoor,
        preferLightweight: lightweight,
        customMaterials: materials.filter((m) => m.is_custom),
      }),
    [minYield, maxTemp, outdoor, lightweight, materials],
  );

  function toggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      return [...prev.slice(-2), id];
    });
  }

  async function submitCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    await onAddCustomMaterial({
      name: newName.trim(),
      category: 'custom',
      density_g_cm3: parseFloat(newDensity) || 1.2,
      tensile_strength_mpa: (parseFloat(newYield) || 50) * 1.15,
      yield_strength_mpa: parseFloat(newYield) || 50,
      elastic_modulus_gpa: parseFloat(newModulus) || 3.0,
      thermal_conductivity_w_mk: 0.25,
      melting_or_tg_temp_c: (parseFloat(newTemp) || 90) + 35,
      max_operating_temp_c: parseFloat(newTemp) || 90,
      chemical_resistance: 'moderate',
      cost_per_kg_usd: parseFloat(newCost) || 45,
      summary: 'Custom user-registered material datasheet entry.',
    });
    setNewName('');
    setShowCustomForm(false);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#252F3D] pb-5">
        <div>
          <p className="text-xs tracking-[0.2em] text-[#AAB7C8]" style={{ fontFamily: 'var(--cd-label)' }}>
            02 · The Identity
          </p>
          <h2
            className="mt-1 text-3xl font-semibold text-[#F4F3EF]"
            style={{ fontFamily: 'var(--cd-heading)' }}
          >
            Material Intelligence Explorer
          </h2>
          <p className="mt-1 text-sm text-[#929CAB]">
            {materials.length} reference & custom engineering materials with ASTM/ASM baseline properties.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCustomForm((v) => !v)}
          className="cd-btn-metallic inline-flex items-center gap-1.5 rounded-[12px] px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--cd-nav)' }}
        >
          <Plus className="h-3.5 w-3.5" />
          Register Custom Material
        </button>
      </div>

      {showCustomForm && (
        <form
          onSubmit={submitCustom}
          className="grid grid-cols-2 gap-3 rounded-xl border border-[#2a3b5e] bg-[#0b1120] p-5 sm:grid-cols-6"
        >
          <input
            type="text"
            aria-label="Custom material name"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Material name"
            className="col-span-2 rounded-lg border border-[#263657] bg-[#070b14] px-3 py-2 text-sm text-white placeholder-[#677894] focus:border-[#C8A96B] focus:outline-none"
          />
          <input
            type="number"
            aria-label="Density in grams per cubic centimeter"
            step="0.01"
            value={newDensity}
            onChange={(e) => setNewDensity(e.target.value)}
            placeholder="Density g/cm³"
            className="rounded-lg border border-[#263657] bg-[#070b14] px-3 py-2 text-sm text-white focus:border-[#C8A96B] focus:outline-none"
          />
          <input
            type="number"
            aria-label="Yield strength in MPa"
            value={newYield}
            onChange={(e) => setNewYield(e.target.value)}
            placeholder="Yield MPa"
            className="rounded-lg border border-[#263657] bg-[#070b14] px-3 py-2 text-sm text-white focus:border-[#C8A96B] focus:outline-none"
          />
          <input
            type="number"
            aria-label="Maximum operating temperature in Celsius"
            value={newTemp}
            onChange={(e) => setNewTemp(e.target.value)}
            placeholder="Max °C"
            className="rounded-lg border border-[#263657] bg-[#070b14] px-3 py-2 text-sm text-white focus:border-[#C8A96B] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#C8A96B] px-4 py-2 text-xs font-semibold text-[#080c15] hover:bg-[#d8bc82]"
          >
            Save Material
          </button>
          <div className="col-span-2 flex gap-3 sm:col-span-6 text-xs text-[#8fa0bc]">
            <label className="flex items-center gap-2">
              Modulus (GPa)
              <input
                type="number"
                step="0.1"
                value={newModulus}
                onChange={(e) => setNewModulus(e.target.value)}
                className="w-20 rounded border border-[#263657] bg-[#070b14] px-2 py-1 text-white"
              />
            </label>
            <label className="flex items-center gap-2">
              Cost ($/kg)
              <input
                type="number"
                value={newCost}
                onChange={(e) => setNewCost(e.target.value)}
                className="w-20 rounded border border-[#263657] bg-[#070b14] px-2 py-1 text-white"
              />
            </label>
          </div>
        </form>
      )}

      {/* Intelligent Recommender */}
      <section className="cd-card p-6">
        <h3 className="text-base font-semibold text-[#f1f4fa]">Material Recommender</h3>
        <div className="mt-4 flex flex-wrap items-center gap-6 text-xs text-[#b7c5dc]">
          <label className="flex items-center gap-2.5">
            Min Yield
            <input
              type="range"
              min={10}
              max={400}
              step={10}
              value={minYield}
              onChange={(e) => setMinYield(Number(e.target.value))}
              className="w-24 accent-[#C8A96B]"
            />
            <span className="tabular-nums text-[#C8A96B]" style={{ fontFamily: 'var(--font-mono)' }}>
              {minYield} MPa
            </span>
          </label>
          <label className="flex items-center gap-2.5">
            Operating Temp
            <input
              type="range"
              min={25}
              max={250}
              step={5}
              value={maxTemp}
              onChange={(e) => setMaxTemp(Number(e.target.value))}
              className="w-24 accent-[#C8A96B]"
            />
            <span className="tabular-nums text-[#C8A96B]" style={{ fontFamily: 'var(--font-mono)' }}>
              {maxTemp} °C
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={outdoor}
              onChange={(e) => setOutdoor(e.target.checked)}
              className="accent-[#C8A96B]"
            />
            Outdoor / Chemical
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={lightweight}
              onChange={(e) => setLightweight(e.target.checked)}
              className="accent-[#C8A96B]"
            />
            Prioritize Lightweight
          </label>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {recs.map((rec) => (
            <div
              key={rec.profile.id}
              className="rounded-lg border border-[#1d2942] bg-[#080d18] p-3.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-sm font-medium text-[#f1f4fa]">
                  {rec.profile.name.split(' (')[0]}
                </p>
                <span
                  className="text-xs text-[#C8A96B] tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {rec.score}%
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8fa0bc]">{rec.rationale}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Side-by-Side Comparison */}
      {compared.length > 0 && (
        <section className="cd-card p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">
            Side-by-Side Comparison ({compared.length}/3)
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#1c2840] text-xs text-[#8394b0]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Property</th>
                  {compared.map((m) => (
                    <th key={m.id} className="py-2 pr-4 font-medium text-[#C8A96B]">
                      {m.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#162034] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                <tr>
                  <td className="py-2.5 pr-4 text-xs text-[#8fa0bc]" style={{ fontFamily: 'var(--font-sans)' }}>Density (g/cm³)</td>
                  {compared.map((m) => <td key={m.id} className="py-2.5 pr-4">{m.density_g_cm3}</td>)}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-xs text-[#8fa0bc]" style={{ fontFamily: 'var(--font-sans)' }}>Yield / Tensile (MPa)</td>
                  {compared.map((m) => <td key={m.id} className="py-2.5 pr-4">{m.yield_strength_mpa} / {m.tensile_strength_mpa}</td>)}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-xs text-[#8fa0bc]" style={{ fontFamily: 'var(--font-sans)' }}>Specific Strength</td>
                  {compared.map((m) => <td key={m.id} className="py-2.5 pr-4">{specificStrength(m)}</td>)}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-xs text-[#8fa0bc]" style={{ fontFamily: 'var(--font-sans)' }}>Elastic Modulus (GPa)</td>
                  {compared.map((m) => <td key={m.id} className="py-2.5 pr-4">{m.elastic_modulus_gpa}</td>)}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-xs text-[#8fa0bc]" style={{ fontFamily: 'var(--font-sans)' }}>Max Operating Temp</td>
                  {compared.map((m) => <td key={m.id} className="py-2.5 pr-4">{m.max_operating_temp_c} °C</td>)}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-xs text-[#8fa0bc]" style={{ fontFamily: 'var(--font-sans)' }}>Cost ($/kg) · $/100MPa</td>
                  {compared.map((m) => <td key={m.id} className="py-2.5 pr-4">${m.cost_per_kg_usd} · ${costPerStrengthUnit(m)}</td>)}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-xs text-[#8fa0bc]" style={{ fontFamily: 'var(--font-sans)' }}>Data Source</td>
                  {compared.map((m) => (
                    <td key={m.id} className="py-2.5 pr-4 text-xs text-[#8fa0bc]" style={{ fontFamily: 'var(--font-sans)' }}>
                      {m.data_source}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Full Material Catalog */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-[#C8A96B] text-[#080c15]'
                  : 'bg-[#0d1424] text-[#9aa8c0] hover:text-white'
              }`}
            >
              {cat.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m) => {
            const isComp = compareIds.includes(m.id);
            return (
              <article
                key={m.id}
                className={`rounded-xl border p-5 transition ${
                  isComp ? 'border-[#C8A96B]/70 bg-[#10182b]' : 'border-[#1f2c48] bg-[#0b1120]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs capitalize text-[#8fa0bc]">
                      {m.category.replace('_', ' ')} · {m.chemical_resistance} chem. resistance
                    </p>
                    <h4 className="mt-1 text-base font-semibold text-[#f1f4fa]">{m.name}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCompare(m.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium transition whitespace-nowrap shrink-0 ${
                      isComp
                        ? 'bg-[#C8A96B] text-[#080c15]'
                        : 'border border-[#263657] text-[#a8b6cc] hover:border-[#C8A96B]'
                    }`}
                  >
                    {isComp ? 'Compared' : 'Compare'}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#98a8c2]">{m.summary}</p>
                <div
                  className="mt-4 grid grid-cols-3 gap-2 border-t border-[#1a253b] pt-3 text-xs tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  <div>
                    <span className="block text-[10px] text-[#7888a3]">Yield</span>
                    {m.yield_strength_mpa} MPa
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#7888a3]">Max Temp</span>
                    {m.max_operating_temp_c} °C
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#7888a3]">Cost</span>
                    ${m.cost_per_kg_usd}/kg
                  </div>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-[#72829e]">{m.uncertainty_note}</p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
