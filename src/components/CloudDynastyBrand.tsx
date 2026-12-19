import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

export function CloudDynastyEmblem({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="cdPlatinumStroke" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4F3EF" />
          <stop offset="50%" stopColor="#AAB7C8" />
          <stop offset="100%" stopColor="#315D91" />
        </linearGradient>
        <linearGradient id="cdGoldStroke" x1="12" y1="14" x2="36" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4F3EF" />
          <stop offset="55%" stopColor="#C8A96B" />
          <stop offset="100%" stopColor="#6550A0" />
        </linearGradient>
      </defs>
      {/* Sovereign Celestial Outer Ring */}
      <circle cx="24" cy="24" r="20.5" stroke="url(#cdPlatinumStroke)" strokeWidth="1.25" opacity="0.85" />
      <circle cx="24" cy="24" r="15.5" stroke="#252F3D" strokeWidth="1" />
      {/* Architectural Infinity Meridian */}
      <path
        d="M14.2 24C14.2 20.6 16.9 18.2 19.9 18.2C22.4 18.2 23.8 20.4 24 24C24.2 27.6 25.6 29.8 28.1 29.8C31.1 29.8 33.8 27.4 33.8 24C33.8 20.6 31.1 18.2 28.1 18.2C25.6 18.2 24.2 20.4 24 24C23.8 27.6 22.4 29.8 19.9 29.8C16.9 29.8 14.2 27.4 14.2 24Z"
        stroke="url(#cdGoldStroke)"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Celestial North-South Sovereign Axis */}
      <path d="M24 5.5L25.4 10.6L24 12.2L22.6 10.6L24 5.5Z" fill="#C8A96B" />
      <path d="M24 42.5L25.4 37.4L24 35.8L22.6 37.4L24 42.5Z" fill="#AAB7C8" opacity="0.85" />
      <circle cx="24" cy="24" r="1.8" fill="#F4F3EF" />
    </svg>
  );
}

export function CelestialScrollProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      setProgress(ratio);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent"
    >
      <div
        className="h-full origin-left bg-gradient-to-r from-[#315D91] via-[#AAB7C8] to-[#C8A96B]"
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  );
}

interface DynastyArchitectureSectionProps {
  onNavigate: (section: 'studio' | 'simulation' | 'materials' | 'manufacturing' | 'library') => void;
  onFocusPrompt: () => void;
}

const SEVEN_PILLARS: Array<{
  num: string;
  title: string;
  subtitle: string;
  detail: string;
  actionLabel: string;
  target: 'studio' | 'simulation' | 'materials' | 'manufacturing' | 'library' | 'prompt';
}> = [
  {
    num: '01',
    title: 'The Entrance',
    subtitle: 'The Dynasty Begins',
    detail: 'Eternal luxury meets computational precision — natural language transformed into engineered form.',
    actionLabel: 'Enter Studio',
    target: 'prompt',
  },
  {
    num: '02',
    title: 'The Identity',
    subtitle: 'The DNA of a Dynasty',
    detail: 'Eternal, Celestial, Sovereign, and Intelligent principles governing every material and geometry decision.',
    actionLabel: 'Material DNA',
    target: 'materials',
  },
  {
    num: '03',
    title: 'The Empire',
    subtitle: 'The Ecosystem',
    detail: 'Six master design teams and 125 specialist roles united across five core engineering departments.',
    actionLabel: 'Explore Teams',
    target: 'manufacturing',
  },
  {
    num: '04',
    title: 'The Creation',
    subtitle: 'Ideas Into Reality',
    detail: 'Parametric CAD synthesis, live dimension controls, 2-point caliper inspection, and 17-file bundle exports.',
    actionLabel: 'Start Creating',
    target: 'prompt',
  },
  {
    num: '05',
    title: 'The Vision',
    subtitle: 'Beyond the Horizon',
    detail: 'Analytical mechanics, Pareto trade-off fronts, and 5-scenario stress sweeps for resilient designs.',
    actionLabel: 'Open Simulation',
    target: 'simulation',
  },
  {
    num: '06',
    title: 'The Legacy',
    subtitle: 'Stories That Remain',
    detail: 'Persistent project archive, side-by-side design comparison, traceability graphs, and JSON backups.',
    actionLabel: 'Open Library',
    target: 'library',
  },
  {
    num: '07',
    title: 'The Connection',
    subtitle: 'Enter the Dynasty',
    detail: 'OpenAPI 3.1 endpoints, machine profiles, and human QA gates bridging digital intent to physical craft.',
    actionLabel: 'Manufacturing API',
    target: 'manufacturing',
  },
];

export function DynastyArchitectureSection({
  onNavigate,
  onFocusPrompt,
}: DynastyArchitectureSectionProps) {
  function handlePillarAction(target: (typeof SEVEN_PILLARS)[number]['target']) {
    if (target === 'prompt') {
      onFocusPrompt();
      return;
    }
    onNavigate(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="mt-16 space-y-16 border-t border-[#252F3D] pt-14">
      {/* Founding Typographic Statement */}
      <section className="mx-auto max-w-4xl text-center">
        <p
          className="text-xs tracking-[0.22em] text-[#AAB7C8]"
          style={{ fontFamily: 'var(--cd-label)' }}
        >
          Cloud Dynasty · Founding Philosophy
        </p>
        <h2
          className="mt-4 text-3xl font-semibold tracking-tight text-[#F4F3EF] sm:text-5xl"
          style={{ fontFamily: 'var(--cd-heading)', textWrap: 'balance' }}
        >
          We were never made to fit the sky.
        </h2>
        <p
          className="mt-3 text-2xl italic text-[#C8A96B] sm:text-3xl"
          style={{ fontFamily: 'var(--cd-display)' }}
        >
          We were made to redefine infinity.
        </p>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#929CAB]">
          Royal in presence. Futuristic in execution. Eternal in identity — Infinite Possibilities, One Eternal Dynasty.
        </p>
      </section>

      {/* The Seven Pillars of Cloud Dynasty */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p
              className="text-xs tracking-[0.18em] text-[#AAB7C8]"
              style={{ fontFamily: 'var(--cd-label)' }}
            >
              Permanent Architecture
            </p>
            <h2
              className="mt-1.5 text-3xl font-semibold text-[#F4F3EF]"
              style={{ fontFamily: 'var(--cd-heading)' }}
            >
              The Seven Pillars of Cloud Dynasty
            </h2>
          </div>
          <p className="text-xs text-[#929CAB]">
            Eternal · Celestial · Sovereign · Intelligent
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {SEVEN_PILLARS.map((pillar, idx) => (
            <article
              key={pillar.num}
              className={`cd-card cd-card-interactive flex flex-col justify-between p-5 ${
                idx === 6 ? 'md:col-span-2 lg:col-span-2' : ''
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className="text-3xl font-medium leading-none text-[#C8A96B]/90 tabular-nums"
                    style={{ fontFamily: 'var(--cd-heading)' }}
                  >
                    {pillar.num}
                  </span>
                  <span className="text-[11px] text-[#929CAB]">{pillar.subtitle}</span>
                </div>
                <h3
                  className="mt-3 text-xl font-semibold text-[#F4F3EF]"
                  style={{ fontFamily: 'var(--cd-heading)' }}
                >
                  {pillar.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#929CAB]">
                  {pillar.detail}
                </p>
              </div>

              <div className="mt-5 border-t border-[#252F3D]/80 pt-3">
                <button
                  type="button"
                  onClick={() => handlePillarAction(pillar.target)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#D9E0E8] transition hover:text-[#C8A96B] whitespace-nowrap shrink-0"
                  style={{ fontFamily: 'var(--cd-nav)' }}
                >
                  {pillar.actionLabel}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 05 · The Light Realm (Signature Contrast Dimension) */}
      <section className="overflow-hidden rounded-[14px] border border-[#D9E0E8] bg-gradient-to-br from-[#F4F3EF] via-[#EAECEF] to-[#D9E0E8] p-8 text-[#030509] shadow-[0_20px_60px_#00000055] sm:p-12">
        <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p
              className="text-xs tracking-[0.2em] text-[#315D91]"
              style={{ fontFamily: 'var(--cd-label)' }}
            >
              A Different Dimension · 05
            </p>
            <h2
              className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-[#030509] sm:text-5xl"
              style={{ fontFamily: 'var(--cd-heading)', textWrap: 'balance' }}
            >
              Not everything extraordinary lives in darkness.
            </h2>
            <p
              className="mt-2 text-2xl italic text-[#315D91] sm:text-3xl"
              style={{ fontFamily: 'var(--cd-display)' }}
            >
              Some things are born in light.
            </p>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#252F3D]">
              A space dedicated to clarity, imagination, and the limitless possibilities of creation — where analytical rigor illuminates every structural margin before a single gram of material is fabricated.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 lg:col-span-4 lg:items-end">
            <button
              type="button"
              onClick={() => handlePillarAction('simulation')}
              className="inline-flex items-center gap-2 rounded-[12px] border border-[#080F1D] bg-[#080F1D] px-5 py-3 text-xs font-semibold tracking-wide text-[#F4F3EF] transition hover:bg-[#315D91] hover:border-[#315D91] whitespace-nowrap shrink-0"
              style={{ fontFamily: 'var(--cd-nav)' }}
            >
              Discover the Vision
              <ArrowUpRight className="h-4 w-4" />
            </button>
            <p className="text-xs text-[#252F3D]">
              The Future Has No Ceiling · Where Vision Becomes Legacy
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
