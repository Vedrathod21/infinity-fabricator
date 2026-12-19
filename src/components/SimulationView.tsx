import { useMemo, useState } from 'react';
import { runAnalyticalEvaluation } from '../lib/engineeringPhysics.ts';
import { computeMassProperties } from '../lib/massProperties.ts';
import { computeParetoFront } from '../lib/paretoOptimizer.ts';
import { runScenarioMatrix } from '../lib/scenarioEngine.ts';
import { generateOptimizationAlternatives } from '../lib/optimizer.ts';
import type { OptimizationAlternative } from '../lib/optimizer.ts';
import type { MaterialProfile } from '../lib/materialDatabase.ts';
import type { FabricationResult } from '../lib/models.ts';
import { formatArea, formatLength, formatMass, formatStress, formatTemp, formatVolume } from '../lib/units.ts';
import type { UnitSystem } from '../lib/units.ts';

interface SimulationViewProps {
  result: FabricationResult;
  customMaterials: MaterialProfile[];
  unitSystem: UnitSystem;
  onApplyOptimization: (variant: OptimizationAlternative) => void;
}

export default function SimulationView({
  result,
  customMaterials,
  unitSystem,
  onApplyOptimization,
}: SimulationViewProps) {
  const [appliedLoadN, setAppliedLoadN] = useState(
    result.design.components[0]?.material === 'Aluminum' ||
      result.design.components[0]?.material === 'Steel' ||
      result.design.components[0]?.material === 'Titanium'
      ? 120
      : 25,
  );
  const [ambientTempC, setAmbientTempC] = useState(25);

  const analytical = useMemo(
    () => runAnalyticalEvaluation(result, { appliedLoadN, ambientTempC, customMaterials }),
    [result, appliedLoadN, ambientTempC, customMaterials],
  );
  const massProps = useMemo(
    () => computeMassProperties(result, customMaterials),
    [result, customMaterials],
  );
  const pareto = useMemo(
    () => computeParetoFront(result, appliedLoadN),
    [result, appliedLoadN],
  );
  const scenarioReport = useMemo(
    () => runScenarioMatrix(result, { nominalLoadN: appliedLoadN, nominalTempC: ambientTempC, customMaterials }),
    [result, appliedLoadN, ambientTempC, customMaterials],
  );

  const alternatives = useMemo(() => generateOptimizationAlternatives(result), [result]);

  const scorePct = Math.round(result.simulation.structural_integrity_score * 100);
  const gaugeDash = 251.2;
  const gaugeOffset = gaugeDash - (gaugeDash * scorePct) / 100;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1f2c48] pb-5">
        <div>
          <h2
            className="text-3xl font-semibold text-[#f1f4fa]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Engineering Simulation & Optimization
          </h2>
          <p className="mt-1 text-sm text-[#98a8c2]">
            {result.design.title} · Provenance: Analytical Approximation (Not Certified FEA)
          </p>
        </div>

        {/* Interactive Load / Temperature Inputs */}
        <div className="flex flex-wrap items-center gap-5 rounded-lg border border-[#1f2c48] bg-[#0b1120] px-4 py-2.5 text-xs text-[#b7c5dc]">
          <label className="flex items-center gap-2">
            Load
            <input
              type="range"
              min={5}
              max={500}
              step={5}
              value={appliedLoadN}
              onChange={(e) => setAppliedLoadN(Number(e.target.value))}
              className="w-24 accent-[#C8A96B]"
            />
            <span className="tabular-nums text-[#C8A96B]" style={{ fontFamily: 'var(--font-mono)' }}>
              {appliedLoadN} N
            </span>
          </label>
          <label className="flex items-center gap-2">
            Ambient
            <input
              type="range"
              min={-10}
              max={120}
              step={5}
              value={ambientTempC}
              onChange={(e) => setAmbientTempC(Number(e.target.value))}
              className="w-20 accent-[#C8A96B]"
            />
            <span className="tabular-nums text-[#C8A96B]" style={{ fontFamily: 'var(--font-mono)' }}>
              {ambientTempC} °C
            </span>
          </label>
        </div>
      </div>

      {/* Top Analysis Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6 lg:col-span-4">
          <svg viewBox="0 0 180 110" className="w-48">
            <path d="M 18 96 A 72 72 0 0 1 162 96" fill="none" stroke="#1b263d" strokeWidth="12" strokeLinecap="round" />
            <path
              d="M 18 96 A 72 72 0 0 1 162 96"
              fill="none"
              stroke={analytical.factor_of_safety >= 1.5 ? '#C8A96B' : '#d96b6b'}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={gaugeDash}
              strokeDashoffset={gaugeOffset}
            />
            <text x="90" y="78" textAnchor="middle" fill="#f1f4fa" fontSize="28" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
              {analytical.factor_of_safety.toFixed(2)}×
            </text>
            <text x="90" y="98" textAnchor="middle" fill="#8fa0bc" fontSize="11" fontFamily="Manrope, sans-serif">
              Analytical Safety Factor
            </text>
          </svg>
          <p className="mt-2 text-center text-xs text-[#98a8c2]">
            {analytical.factor_of_safety >= 2
              ? 'Adequate static margin for prototype testing.'
              : analytical.factor_of_safety >= 1.2
                ? 'Marginal safety factor — consider reinforcing walls.'
                : 'Below yield margin under selected load.'}
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6 lg:col-span-8">
          <div>
            <p className="text-xs text-[#8bb8ee]">{analytical.formula_label}</p>
            <p className="mt-2 text-sm leading-relaxed text-[#a8b6cc]">
              {analytical.provenance_note}
            </p>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-5 border-t border-[#1c2840] pt-5 sm:grid-cols-5">
            <div>
              <p className="text-xs text-[#8394b0]">Peak Bending Stress</p>
              <p className="mt-1 text-lg font-semibold text-[#f1f4fa] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                {formatStress(analytical.max_bending_stress_mpa, unitSystem)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8394b0]">Allowable (Derated)</p>
              <p className="mt-1 text-lg font-semibold text-[#f1f4fa] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                {formatStress(analytical.allowable_stress_mpa, unitSystem)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8394b0]">Est. Deflection</p>
              <p className="mt-1 text-lg font-semibold text-[#f1f4fa] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                {formatLength(analytical.estimated_deflection_mm, unitSystem, 3)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8394b0]">1st Mode Vib. (Est.)</p>
              <p className="mt-1 text-lg font-semibold text-[#f1f4fa] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                {analytical.natural_frequency_hz} Hz
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8394b0]">Thermal Margin</p>
              <p
                className={`mt-1 text-lg font-semibold tabular-nums ${
                  analytical.thermal_margin_c < 15 ? 'text-red-300' : 'text-[#C8A96B]'
                }`}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {formatTemp(analytical.thermal_margin_c, unitSystem)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Assembly Mass Properties & Inertia + Pareto Trade-Off Explorer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6 lg:col-span-5">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Mass Properties & Inertia</h3>
          <p className="mt-1 text-[11px] text-[#7f8fa8]">{massProps.provenance_note}</p>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-xs tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
            <div>
              <dt className="text-[#8394b0]" style={{ fontFamily: 'var(--font-sans)' }}>Total Mass</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[#C8A96B]">{formatMass(massProps.total_mass_g, unitSystem)}</dd>
            </div>
            <div>
              <dt className="text-[#8394b0]" style={{ fontFamily: 'var(--font-sans)' }}>Volume</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[#f1f4fa]">{formatVolume(massProps.total_volume_cm3, unitSystem)}</dd>
            </div>
            <div>
              <dt className="text-[#8394b0]" style={{ fontFamily: 'var(--font-sans)' }}>Surface Area</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[#f1f4fa]">{formatArea(massProps.total_surface_area_cm2, unitSystem)}</dd>
            </div>
            <div>
              <dt className="text-[#8394b0]" style={{ fontFamily: 'var(--font-sans)' }}>Center of Mass (mm)</dt>
              <dd className="mt-0.5 text-xs text-[#dce2ee]">
                ({massProps.center_of_mass_mm.join(', ')})
              </dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-[#1c2840] pt-3 text-xs tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
            <span className="text-[#8394b0]" style={{ fontFamily: 'var(--font-sans)' }}>Principal Inertia (g·mm²): </span>
            <span className="text-[#b7c5dc]">
              Ixx {massProps.inertia_g_mm2.ixx.toLocaleString()} · Iyy {massProps.inertia_g_mm2.iyy.toLocaleString()} · Izz {massProps.inertia_g_mm2.izz.toLocaleString()}
            </span>
          </div>
        </section>

        <section className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold text-[#f1f4fa]">Multi-Objective Pareto Front</h3>
            <span className="text-[11px] text-[#8394b0]">{pareto.frontier.length} non-dominated / {pareto.candidates.length} evaluated</span>
          </div>
          <p className="mt-1 text-[11px] text-[#7f8fa8]">{pareto.method}. {pareto.note}</p>
          {(() => {
            const maxCost = Math.max(10, ...pareto.candidates.map((c) => c.unit_cost_usd));
            const maxFos = Math.max(4, ...pareto.candidates.map((c) => c.safety_factor));
            return (
              <svg viewBox="0 0 460 150" className="mt-3 w-full h-40">
                <rect x="38" y="10" width="404" height="114" fill="#070b14" stroke="#1f2c48" strokeWidth="1" />
                {pareto.candidates.map((c) => {
                  const x = 44 + (c.unit_cost_usd / maxCost) * 390;
                  const y = 118 - (c.safety_factor / maxFos) * 102;
                  return (
                    <circle
                      key={c.id}
                      cx={x}
                      cy={y}
                      r={c.is_pareto_optimal ? 4.8 : 3.0}
                      fill={c.is_pareto_optimal ? '#C8A96B' : '#315D91'}
                      opacity={c.is_pareto_optimal ? 0.98 : 0.45}
                    >
                      <title>{`${c.material} (${c.wall_mm} mm): $${c.unit_cost_usd}, ${c.mass_g} g, FoS ${c.safety_factor}×${c.is_pareto_optimal ? ' [Pareto]' : ''}`}</title>
                    </circle>
                  );
                })}
                <text x="240" y="142" textAnchor="middle" fill="#8394b0" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
                  Estimated Unit Cost (USD) — 0 to ${maxCost.toFixed(0)}
                </text>
                <text x="14" y="68" textAnchor="middle" fill="#8394b0" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" transform="rotate(-90 14 68)">
                  FoS (×)
                </text>
              </svg>
            );
          })()}
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#98a8c2]">
            {pareto.frontier.slice(0, 4).map((c) => (
              <span key={c.id} style={{ fontFamily: 'var(--font-mono)' }}>
                <span className="text-[#C8A96B]">●</span> {c.material} {c.wall_mm}mm · ${c.unit_cost_usd} · {c.safety_factor}×
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* Scenario Stress Matrix */}
      <section className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Operating Scenario Stress Matrix</h3>
          <span className="text-[11px] text-[#8394b0]">Analytical sensitivity sweep · Not certified FEA</span>
        </div>
        <p className="mt-1 text-xs text-[#7f8fa8]">{scenarioReport.provenance_note}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-[#1c2840] text-[#8394b0]">
              <tr>
                <th className="py-2 font-medium">Scenario</th>
                <th className="py-2 font-medium text-right">Load</th>
                <th className="py-2 font-medium text-right">Ambient</th>
                <th className="py-2 font-medium text-right">Peak Stress</th>
                <th className="py-2 font-medium text-right">Deflection</th>
                <th className="py-2 font-medium text-right">FoS</th>
                <th className="py-2 font-medium text-right">Status</th>
                <th className="py-2 pl-4 font-medium">Recommended Mitigation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#162034] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
              {scenarioReport.scenarios.map((sc) => (
                <tr key={sc.id}>
                  <td className="py-2.5 text-[#f1f4fa]" style={{ fontFamily: 'var(--font-sans)' }}>
                    {sc.label} <span className="text-[#7f8fa8]">({sc.load_multiplier}×)</span>
                  </td>
                  <td className="py-2.5 text-right text-[#dce2ee]">{sc.applied_load_n} N</td>
                  <td className="py-2.5 text-right text-[#dce2ee]">{formatTemp(sc.ambient_temp_c, unitSystem)}</td>
                  <td className="py-2.5 text-right text-[#dce2ee]">{formatStress(sc.max_bending_stress_mpa, unitSystem)}</td>
                  <td className="py-2.5 text-right text-[#dce2ee]">{formatLength(sc.estimated_deflection_mm, unitSystem, 3)}</td>
                  <td className="py-2.5 text-right text-[#f1f4fa]">{sc.factor_of_safety.toFixed(2)}×</td>
                  <td
                    className={`py-2.5 text-right uppercase ${
                      sc.status === 'nominal'
                        ? 'text-[#C8A96B]'
                        : sc.status === 'critical'
                          ? 'text-red-300'
                          : 'text-[#8bb8ee]'
                    }`}
                  >
                    {sc.status}
                  </td>
                  <td className="py-2.5 pl-4 text-[#98a8c2]" style={{ fontFamily: 'var(--font-sans)' }}>
                    {sc.mitigation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Conflicts & DFM */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Geometric Interference & DFM</h3>
          <div className="mt-4 space-y-3 text-sm">
            {analytical.geometric_conflicts.length === 0 ? (
              <p className="text-[#98a8c2]">No origin-overlap or lid-seating interference detected.</p>
            ) : (
              analytical.geometric_conflicts.map((c) => (
                <p key={c} className="text-[#e8c68a]">• {c}</p>
              ))
            )}
            <div className="border-t border-[#1c2840] pt-3">
              <p className="text-xs font-medium text-[#8bb8ee]">DFM Observations (DFA Score {analytical.dfa_score}/100)</p>
              <ul className="mt-2 space-y-1.5 text-[#b7c5dc]">
                {analytical.dfm_findings.map((f) => <li key={f}>• {f}</li>)}
              </ul>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">Stress Hotspots & Recommendations</h3>
          <ul className="mt-4 space-y-1.5 text-sm text-[#dce2ee]">
            {result.simulation.stress_hotspots.length === 0 ? (
              <li className="text-[#98a8c2]">No concentrated hotspots flagged under baseline heuristics.</li>
            ) : (
              result.simulation.stress_hotspots.map((s) => <li key={s}>• {s}</li>)
            )}
          </ul>
          <div className="mt-4 border-t border-[#1c2840] pt-3">
            <ul className="space-y-1.5 text-sm text-[#b7c5dc]">
              {result.simulation.recommendations.map((r) => <li key={r}>• {r}</li>)}
            </ul>
          </div>
        </div>
      </div>

      {/* Design Optimization Alternatives */}
      <section className="space-y-4">
        <div>
          <h3 className="text-xl font-semibold text-[#f1f4fa]" style={{ fontFamily: 'var(--font-display)' }}>
            Optimization Alternatives
          </h3>
          <p className="text-xs text-[#8fa0bc]">
            Compare trade-offs and generate a new optimized design revision in your Library & CAD Studio.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {alternatives.map((alt) => (
            <article key={alt.id} className="flex flex-col justify-between rounded-xl border border-[#1f2c48] bg-[#0b1120] p-5">
              <div>
                <h4 className="text-base font-semibold text-[#f1f4fa]">{alt.label}</h4>
                <p className="mt-2 text-xs leading-relaxed text-[#b7c5dc]">{alt.what_changed}</p>
                <div className="mt-4 grid grid-cols-3 gap-2 border-y border-[#1c2840] py-3 text-xs tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                  <div>
                    <span className="block text-[10px] text-[#7888a3]">Mass</span>
                    {alt.estimated_mass_delta_pct > 0 ? '+' : ''}{alt.estimated_mass_delta_pct}%
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#7888a3]">Cost</span>
                    {alt.estimated_cost_delta_pct > 0 ? '+' : ''}{alt.estimated_cost_delta_pct}%
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#7888a3]">Strength</span>
                    {alt.estimated_strength_delta_pct > 0 ? '+' : ''}{alt.estimated_strength_delta_pct}%
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#8fa0bc]">
                  <strong className="text-[#dce2ee]">Trade-off:</strong> {alt.tradeoffs}
                </p>
                <p className="mt-1.5 text-[11px] text-[#72829e]">
                  Validation: {alt.validation_required}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onApplyOptimization(alt)}
                className="mt-5 w-full rounded-lg border border-[#C8A96B]/60 bg-[#C8A96B]/15 px-4 py-2 text-xs font-semibold text-[#e6cc96] transition hover:bg-[#C8A96B] hover:text-[#080c15]"
              >
                Create {alt.label.replace(' Variant', '')} Revision
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
