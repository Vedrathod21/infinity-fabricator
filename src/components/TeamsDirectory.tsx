import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { MASTER_DOMAIN_TEAMS, matchTeamForIdea } from '../lib/domainTeams.ts';
import type { FabricationResult } from '../lib/models.ts';

interface TeamsDirectoryProps {
  result: FabricationResult;
  onLaunchStarter?: (idea: string) => void;
}

export default function TeamsDirectory({ result, onLaunchStarter }: TeamsDirectoryProps) {
  const autoMatch = useMemo(
    () => matchTeamForIdea(`${result.idea} ${result.design.title}`),
    [result.idea, result.design.title],
  );
  const [selectedTeamId, setSelectedTeamId] = useState(autoMatch.team.id);

  useEffect(() => {
    setSelectedTeamId(autoMatch.team.id);
  }, [autoMatch.team.id]);

  const activeTeam =
    MASTER_DOMAIN_TEAMS.find((t) => t.id === selectedTeamId) ?? autoMatch.team;

  return (
    <section className="cd-card p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h3
            className="text-xl font-semibold text-[#F4F3EF]"
            style={{ fontFamily: 'var(--cd-heading)' }}
          >
            Master Multi-Professional Design Teams
          </h3>
          <p className="mt-1 text-xs text-[#929CAB]">
            6 specialized domain teams (deduplicated) · Each structured across 5 core departments · Auto-matched:{' '}
            <span className="text-[#C8A96B]">{autoMatch.team.shortName}</span> ({autoMatch.rationale})
          </p>
        </div>
        {onLaunchStarter && (
          <button
            type="button"
            onClick={() => onLaunchStarter(activeTeam.starterPrompt)}
            className="cd-btn-metallic inline-flex items-center gap-1 rounded-[10px] px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--cd-nav)' }}
          >
            Launch {activeTeam.shortName} Starter
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Team selector tabs */}
      <div className="mt-4 flex flex-wrap gap-1.5 border-b border-[#1c2840] pb-3">
        {MASTER_DOMAIN_TEAMS.map((team) => {
          const isActive = team.id === activeTeam.id;
          const isAuto = team.id === autoMatch.team.id;
          return (
            <button
              key={team.id}
              type="button"
              onClick={() => setSelectedTeamId(team.id)}
              className={`rounded-md px-3 py-1.5 text-xs transition whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#C8A96B] text-[#080c15] font-semibold'
                  : 'border border-[#22304f] bg-[#070b14] text-[#b7c5dc] hover:border-[#C8A96B]'
              }`}
            >
              {team.shortName} ({team.roles.length})
              {isAuto && !isActive ? ' •' : ''}
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[#a8b6cc]">
        <strong className="text-[#f1f4fa]">{activeTeam.name}:</strong> {activeTeam.coreExpertise}
      </p>

      {/* 5 Major Departments */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
        {activeTeam.departments.map((dept) => (
          <div
            key={dept.id}
            className="rounded-lg border border-[#1a2640] bg-[#070b14] p-3.5"
          >
            <h4 className="text-xs font-semibold text-[#C8A96B]">
              {dept.name.replace(' Department', '')}
            </h4>
            <p className="mt-1 text-[11px] leading-snug text-[#7f8fa8]">
              {dept.mandate}
            </p>
            <ul className="mt-2.5 space-y-1 text-[11px] text-[#cfd7e6]">
              {dept.roles.map((role) => (
                <li key={role} className="leading-snug">
                  • {role}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
