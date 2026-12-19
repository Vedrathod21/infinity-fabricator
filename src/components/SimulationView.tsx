import { MATERIAL_THERMAL_LIMIT_C } from '../lib/models.ts';
import type { FabricationResult } from '../lib/models.ts';

interface SimulationViewProps {
  result: FabricationResult;
}

export default function SimulationView({ result }: SimulationViewProps) {
  const { simulation, design, plan } = result;
  const scorePct = Math.round(simulation.structural_integrity_score * 100);
  const confPct = Math.round(simulation.simulation_confidence * 100);
  const primaryMat = design.components[0]?.material ?? 'PLA';
  const thermalLimit =
    simulation.max_temp_c ??
    MATERIAL_THERMAL_LIMIT_C[primaryMat as keyof typeof MATERIAL_THERMAL_LIMIT_C] ??
    70;
  const totalGrams = plan.materials.reduce((s, m) => s + m.quantity_grams, 0) || 1;

  // Component volume proxy for mass distribution bars
  const partShares = design.components.map((c) => {
    const dims = Object.values(c.dimensions_mm);
    const vol = dims.reduce((acc, v) => acc * Math.max(1, v / 10), 1) * c.quantity;
    return { name: c.name, material: c.material, vol };
  });
  const totalVol = partShares.reduce((s, p) => s + p.vol, 0) || 1;

  const gaugeDash = 251.2;
  const gaugeOffset = gaugeDash - (gaugeDash * scorePct) / 100;

  return (
    <div className="space-y-8">
      {/* Top analysis band */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Integrity radial gauge */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6 lg:col-span-4">
          <svg viewBox="0 0 180 110" className="w-48">
            <path
              d="M 18 96 A 72 72 0 0 1 162 96"
              fill="none"
              stroke="#1b263d"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M 18 96 A 72 72 0 0 1 162 96"
              fill="none"
              stroke="#C8A96B"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={gaugeDash}
              strokeDashoffset={gaugeOffset}
            />
            <text
              x="90"
              y="78"
              textAnchor="middle"
              fill="#f1f4fa"
              fontSize="28"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="600"
            >
              {simulation.structural_integrity_score.toFixed(2)}
            </text>
            <text
              x="90"
              y="98"
              textAnchor="middle"
              fill="#8fa0bc"
              fontSize="11"
              fontFamily="Manrope, sans-serif"
            >
              Structural Integrity
            </text>
          </svg>
          <p className="mt-3 text-center text-xs text-[#98a8c2]">
            Confidence {confPct}% · Static Safety Factor{' '}
            <span className="text-[#dce2ee] tabular-nums">
              {(simulation.safety_factor ?? 1.2 + simulation.structural_integrity_score * 1.4).toFixed(2)}×
            </span>
          </p>
        </div>

        {/* Key physical metrics */}
        <div className="flex flex-col justify-between rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6 lg:col-span-8">
          <div>
            <h2
              className="text-2xl font-semibold text-[#f1f4fa]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Structural & Thermal Envelope
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#a8b6cc]">
              {simulation.load_path_summary ??
                `Primary load paths route from upper mounting surfaces through ${design.components[0]?.name ?? 'Primary Body'} into the assembly base.`}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-6 border-t border-[#1c2840] pt-5 sm:grid-cols-4">
            <div>
              <p className="text-xs text-[#8394b0]">Thermal Risk</p>
              <p className="mt-1 text-lg font-semibold capitalize text-[#C8A96B]">
                {simulation.thermal_risk}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8394b0]">Thermal Ceiling</p>
              <p
                className="mt-1 text-lg font-semibold text-[#f1f4fa] tabular-nums"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {thermalLimit} °C
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8394b0]">Est. Static Load</p>
              <p
                className="mt-1 text-lg font-semibold text-[#f1f4fa] tabular-nums"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {simulation.estimated_load_n ?? 65} N
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8394b0]">Total Mass</p>
              <p
                className="mt-1 text-lg font-semibold text-[#f1f4fa] tabular-nums"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {totalGrams.toFixed(1)} g
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Distribution + Hotspots & Recommendations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">
            Component Mass Share
          </h3>
          <p className="mt-1 text-xs text-[#8394b0]">
            Relative bounding-volume contribution across {design.components.length} sub-assemblies.
          </p>
          <div className="mt-5 space-y-4">
            {partShares.map((p) => {
              const pct = Math.max(4, Math.round((p.vol / totalVol) * 100));
              return (
                <div key={p.name}>
                  <div className="mb-1.5 flex items-baseline justify-between text-sm">
                    <span className="text-[#dce2ee]">{p.name}</span>
                    <span
                      className="text-xs text-[#98a8c2] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {p.material} · {pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#151e30]">
                    <div
                      className="h-full rounded-full bg-[#C8A96B]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[#1f2c48] bg-[#0b1120] p-6">
          <h3 className="text-base font-semibold text-[#f1f4fa]">
            Stress Hotspots & Recommendations
          </h3>

          <div className="mt-4">
            <p className="text-xs font-medium text-[#C8A96B]">Identified Hotspots</p>
            {simulation.stress_hotspots.length === 0 ? (
              <p className="mt-1.5 text-sm text-[#98a8c2]">
                No concentrated stress hotspots flagged under heuristic evaluation.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-sm text-[#dce2ee]">
                {simulation.stress_hotspots.map((spot) => (
                  <li key={spot} className="leading-relaxed">
                    • {spot}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-6 border-t border-[#1c2840] pt-5">
            <p className="text-xs font-medium text-[#8bb8ee]">Engineering Recommendations</p>
            <ul className="mt-2 space-y-1.5 text-sm text-[#b7c5dc]">
              {simulation.recommendations.map((rec) => (
                <li key={rec} className="leading-relaxed">
                  • {rec}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <p className="text-xs text-[#7d8da6]">
        Heuristic prototype simulation. Always validate structural and thermal performance with certified FEA tooling prior to physical load-bearing production.
      </p>
    </div>
  );
}
