import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Film,
  Pencil,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import { GameMap } from '../types';
import {
  PAPERWHITE_TOTAL_LEVELS,
  getPaperWhiteLevels,
  getPaperWhiteProgress,
} from '../services/paperWhiteCampaign';
import { MapThumbnail } from './MapThumbnail';
import { CampaignCutsceneModal } from './CampaignCutsceneModal';
import { sounds } from '../services/sound';

interface PaperWhiteAppViewProps {
  onBack: () => void;
  onPlayMap: (map: GameMap) => void;
}

type RangeTab = 'all' | '1-20' | '21-40' | '41-60' | '61-80' | '81-100' | 'bosses';

const RANGE_TABS: Array<{ id: RangeTab; label: string }> = [
  { id: 'all', label: 'All 100' },
  { id: '1-20', label: '1–20' },
  { id: '21-40', label: '21–40' },
  { id: '41-60', label: '41–60' },
  { id: '61-80', label: '61–80' },
  { id: '81-100', label: '81–100' },
  { id: 'bosses', label: 'Bosses (10)' },
];

export const PaperWhiteAppView: React.FC<PaperWhiteAppViewProps> = ({
  onBack,
  onPlayMap,
}) => {
  const [progress, setProgress] = useState(() => getPaperWhiteProgress());
  const [range, setRange] = useState<RangeTab>('all');
  const [search, setSearch] = useState('');
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return localStorage.getItem('cag_paperwhite_intro_seen_v1') !== '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const sync = () => setProgress(getPaperWhiteProgress());
    window.addEventListener('cag_paperwhite_progress_updated', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('cag_paperwhite_progress_updated', sync);
      window.removeEventListener('focus', sync);
    };
  }, []);

  const levels = useMemo(() => getPaperWhiteLevels(), []);
  const clearedCount = useMemo(
    () => Object.keys(progress.clearedLevels).length,
    [progress]
  );

  const nextLevel = useMemo(() => {
    for (let i = 1; i <= PAPERWHITE_TOTAL_LEVELS; i++) {
      if (!progress.clearedLevels[i]) return levels[i - 1];
    }
    return levels[0];
  }, [levels, progress]);

  const filteredLevels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return levels.filter((m, idx) => {
      const num = idx + 1;
      if (range === 'bosses' && num % 10 !== 0) return false;
      if (range === '1-20' && (num < 1 || num > 20)) return false;
      if (range === '21-40' && (num < 21 || num > 40)) return false;
      if (range === '41-60' && (num < 41 || num > 60)) return false;
      if (range === '61-80' && (num < 61 || num > 80)) return false;
      if (range === '81-100' && (num < 81 || num > 100)) return false;
      if (q) {
        return (
          String(num).includes(q) ||
          m.title.toLowerCase().includes(q) ||
          (m.description || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [levels, range, search]);

  const finishIntro = () => {
    try {
      localStorage.setItem('cag_paperwhite_intro_seen_v1', '1');
    } catch {}
    setShowIntro(false);
  };

  return (
    <div
      className="fixed inset-0 bottom-14 z-[60] flex flex-col overflow-hidden text-[#1C1917] select-none"
      style={{
        backgroundColor: '#FAF5EA',
        backgroundImage: [
          'linear-gradient(90deg, transparent 58px, rgba(212, 92, 92, 0.22) 58px, rgba(212, 92, 92, 0.22) 60px, transparent 60px)',
          'repeating-linear-gradient(180deg, transparent 0px, transparent 31px, rgba(28, 25, 23, 0.085) 31px, rgba(28, 25, 23, 0.085) 32px)',
          'radial-gradient(circle at 20% 10%, rgba(255, 255, 255, 0.7), transparent 55%)',
          'radial-gradient(circle at 85% 90%, rgba(214, 200, 172, 0.35), transparent 50%)',
        ].join(','),
      }}
    >
      {/* Top Notebook Header */}
      <header className="shrink-0 px-4 sm:px-6 pt-3 pb-3 border-b-2 border-[#1C1917]/15 bg-[#FBF7EE]/92 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onBack();
              }}
              className="h-10 px-3.5 rounded-xl bg-white border-2 border-[#1C1917]/85 text-[#1C1917] text-xs font-bold inline-flex items-center gap-1.5 shadow-[2px_2px_0_#1C1917] hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0_#1C1917] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_#1C1917] transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-white border-2 border-[#1C1917] shadow-[2px_2px_0_#1C1917] flex items-center justify-center shrink-0 -rotate-3">
                <Pencil className="w-5 h-5 text-[#1C1917]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-[#1C1917] truncate">
                    Cubio PaperWhite
                  </h1>
                  <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md border border-[#1C1917]/30 bg-white/80 text-[10px] font-mono font-bold uppercase tracking-wider text-[#44403C]">
                    Sketch Edition
                  </span>
                </div>
                <p className="text-xs font-mono text-[#57534E]">
                  {clearedCount} / {PAPERWHITE_TOTAL_LEVELS} pages cleared · 100 pencil levels &amp; 10 bosses
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowIntro(true);
              }}
              className="h-10 px-3.5 rounded-xl bg-white border-2 border-[#1C1917]/70 text-[#1C1917] text-xs font-bold inline-flex items-center gap-1.5 shadow-[2px_2px_0_rgba(28,25,23,0.45)] hover:bg-[#F5EFE2] cursor-pointer transition"
            >
              <Film className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Watch Intro</span>
            </button>

            {nextLevel && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onPlayMap(nextLevel);
                }}
                className="h-10 px-4 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF5EA] border-2 border-[#1C1917] text-xs font-bold inline-flex items-center gap-2 shadow-[2px_2px_0_rgba(28,25,23,0.3)] cursor-pointer transition active:scale-[0.98]"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>
                  {clearedCount > 0 ? 'Continue' : 'Start'} · Page{' '}
                  {nextLevel.id.replace('PAPERWHITE-', '')}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Progress & Filter Toolbar */}
      <div className="shrink-0 px-4 sm:px-6 py-3 border-b border-[#1C1917]/10 bg-[#FBF7EE]/75">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {RANGE_TABS.map((tab) => {
              const active = range === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setRange(tab.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border-2 transition cursor-pointer ${
                    active
                      ? 'bg-[#1C1917] text-[#FAF5EA] border-[#1C1917] shadow-[2px_2px_0_rgba(28,25,23,0.28)]'
                      : 'bg-white/90 text-[#1C1917] border-[#1C1917]/25 hover:border-[#1C1917]/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find page # or title..."
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-white border-2 border-[#1C1917]/30 focus:border-[#1C1917] text-xs font-mono text-[#1C1917] placeholder-[#78716C] outline-none shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)]"
            />
          </div>
        </div>
      </div>

      {/* Main Ruled-Paper Level Index */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        <div className="max-w-6xl mx-auto">
          {/* Paper Completion Strip */}
          <div className="mb-5 p-4 rounded-2xl bg-white/95 border-2 border-[#1C1917] shadow-[3px_3px_0_rgba(28,25,23,0.85)] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#FAF5EA] border-2 border-dashed border-[#1C1917]/40 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-[#1C1917]" />
              </div>
              <div>
                <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#57534E]">
                  Sketchbook Progress
                </div>
                <div className="font-display font-bold text-base text-[#1C1917]">
                  {clearedCount === 0
                    ? 'Fresh blank notebook — ink your first run!'
                    : clearedCount >= PAPERWHITE_TOTAL_LEVELS
                    ? 'Notebook complete! Every single page cleared.'
                    : `${PAPERWHITE_TOTAL_LEVELS - clearedCount} pages left to clear`}
                </div>
              </div>
            </div>
            <div className="w-full sm:w-56">
              <div className="flex items-center justify-between text-[11px] font-mono font-bold text-[#44403C] mb-1">
                <span>Completion</span>
                <span>{Math.round((clearedCount / PAPERWHITE_TOTAL_LEVELS) * 100)}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-[#E7E0D0] border border-[#1C1917]/40 overflow-hidden">
                <div
                  className="h-full bg-[#1C1917] transition-all duration-300"
                  style={{ width: `${Math.min(100, (clearedCount / PAPERWHITE_TOTAL_LEVELS) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {filteredLevels.length === 0 ? (
            <div className="p-10 rounded-2xl bg-white/90 border-2 border-dashed border-[#1C1917]/35 text-center font-mono text-sm text-[#57534E]">
              No sketch pages match &ldquo;{search}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 pb-6">
              {filteredLevels.map((lvl) => {
                const lvlNum = Number(lvl.id.replace('PAPERWHITE-', ''));
                const isBoss = lvlNum % 10 === 0;
                const cleared = Boolean(progress.clearedLevels[lvlNum]);
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      onPlayMap(lvl);
                    }}
                    className={`group rounded-2xl border-2 p-3 flex items-center gap-3 text-left transition cursor-pointer ${
                      cleared
                        ? 'bg-[#F0EAD8] border-[#1C1917] shadow-[3px_3px_0_#1C1917]'
                        : isBoss
                        ? 'bg-white border-[#1C1917] shadow-[3px_3px_0_#1C1917] hover:-translate-y-0.5'
                        : 'bg-white/95 border-[#1C1917]/35 hover:border-[#1C1917] shadow-[2px_2px_0_rgba(28,25,23,0.18)] hover:shadow-[3px_3px_0_#1C1917] hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="w-20 h-14 rounded-lg overflow-hidden shrink-0 border-2 border-[#1C1917]/75 bg-white">
                      <MapThumbnail map={lvl} compact className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-extrabold text-xs text-[#1C1917] tabular-nums">
                          #{String(lvlNum).padStart(2, '0')}
                        </span>
                        {isBoss && (
                          <span className="px-1.5 py-0.5 rounded bg-[#1C1917] text-[#FAF5EA] text-[9px] font-mono font-bold uppercase tracking-wider">
                            Boss
                          </span>
                        )}
                        {cleared && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-[#1C1917] bg-white text-[#1C1917] text-[9px] font-mono font-bold">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                            Done
                          </span>
                        )}
                      </div>
                      <div className="font-display font-bold text-sm text-[#1C1917] truncate">
                        {lvl.title}
                      </div>
                      <div className="text-[11px] font-mono text-[#57534E] flex items-center gap-1">
                        {cleared ? (
                          <>
                            <Award className="w-3 h-3 text-[#1C1917]" />
                            <span>Stamped</span>
                          </>
                        ) : (
                          <span>{lvl.difficulty || 'Normal'}</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {showIntro && (
        <CampaignCutsceneModal
          mode="paperwhite_intro"
          onComplete={finishIntro}
          onClose={finishIntro}
        />
      )}
    </div>
  );
};
