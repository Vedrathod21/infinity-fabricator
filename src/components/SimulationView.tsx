import { useMemo, useState } from 'react';
import { runAnalyticalEvaluation } from '../lib/engineeringPhysics.ts';
import { generateOptimizationAlternatives } from '../lib/optimizer.ts';
import type { OptimizationAlternative } from '../lib/optimizer.ts';
import type { MaterialProfile } from '../lib/materialDatabase.ts';
import type { FabricationResult } from '../lib/models.ts';

interface SimulationViewProps {
  result: FabricationResult;
  customMaterials: MaterialProfile[];
  onApplyOptimization: (variant: OptimizationAlternative) => void;
}

export default function SimulationView({
  result,
  customMaterials,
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
                {analytical.max_bending_stress_mpa} MPa
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8394b0]">Allowable (Derated)</p>
              <p className="mt-1 text-lg font-semibold text-[#f1f4fa] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                {analytical.allowable_stress_mpa} MPa
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8394b0]">Est. Deflection</p>
              <p className="mt-1 text-lg font-semibold text-[#f1f4fa] tabular-nums" style={{ fontFamily: 'var(--font-mono)' }}>
                {analytical.estimated_deflection_mm} mm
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
                {analytical.thermal_margin_c} °C
              </p>
            </div>
          </div>
        </div>
      </div>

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
