import React, { useState, useEffect } from 'react';
import { Check, Search } from 'lucide-react';
import { SUBTITLE_STYLES, SUBTITLE_CATEGORIES } from '../data/subtitleStyles';
import { SpotlightCard } from './ReactBitsUI';

export function SubtitleGallery({ selectedStyleId, onSelectStyle, onGoToEditor }) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => (t + 1) % 3), 800);
    return () => clearInterval(id);
  }, []);

  const filtered = SUBTITLE_STYLES.filter((s) => {
    const matchCat = category === 'All' || s.category === category;
    const matchQ =
      !query.trim() ||
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.category.toLowerCase().includes(query.toLowerCase());
    return matchCat && matchQ;
  });

  const sampleWords = ['WATCH', 'THIS', 'HOOK'];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0b0b0d] p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-[#ececea]">
            Subtitle Style Lab ({SUBTITLE_STYLES.length} Presets)
          </h2>
          <p className="mt-1 text-xs text-[#9a9a96]">
            Select any preset to apply it live to your active clip and burn it into exported videos.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7e7e7a]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter styles"
            className="w-full rounded-xl border border-white/[0.1] bg-[#050505] py-2 pl-8 pr-3 text-xs text-[#ececea] placeholder:text-[#666662] focus:border-[#4d7cff] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {SUBTITLE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              category === cat
                ? 'bg-[#173FAD] text-white'
                : 'border border-white/[0.08] bg-[#0b0b0d] text-[#b4b4b0] hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {filtered.map((style) => {
          const isSelected = style.id === selectedStyleId;
          return (
            <SpotlightCard
              key={style.id}
              enableTilt
              onClick={() => {
                onSelectStyle(style.id);
                onGoToEditor?.();
              }}
              className={`cursor-pointer p-4 transition-all ${
                isSelected ? 'border-[#4d7cff] bg-[#0e1222]' : 'hover:border-white/[0.18]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#ececea]">{style.name}</span>
                {isSelected ? (
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#173FAD] text-white">
                    <Check className="h-3 w-3" />
                  </span>
                ) : (
                  <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-[#9a9a96]">
                    {style.category}
                  </span>
                )}
              </div>

              <div className="mt-3 flex h-20 items-center justify-center overflow-hidden rounded-xl border border-white/[0.06] bg-[#050505] px-2.5">
                <div
                  className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-center"
                  style={{
                    fontFamily: style.fontFamily,
                    fontWeight: style.fontWeight,
                    fontStyle: style.fontStyle,
                    fontSize: '0.8rem',
                    letterSpacing: style.letterSpacing,
                    textTransform: style.textTransform,
                    backgroundColor: style.bgColor !== 'transparent' ? style.bgColor : undefined,
                    padding:
                      style.bgColor !== 'transparent'
                        ? `${Math.max(2, style.paddingY - 2)}px ${Math.max(6, style.paddingX - 4)}px`
                        : undefined,
                    borderRadius: `${Math.min(style.borderRadius, 10)}px`,
                    boxShadow: style.shadow !== 'none' ? style.shadow : undefined,
                  }}
                >
                  {sampleWords.map((word, idx) => {
                    const active = idx === tick;
                    return (
                      <span
                        key={word}
                        className="inline-block transition-transform duration-150"
                        style={{
                          color: active ? style.activeColor : style.baseColor,
                          backgroundColor:
                            active && style.activeBgColor !== 'transparent'
                              ? style.activeBgColor
                              : undefined,
                          padding:
                            active && style.activeBgColor !== 'transparent' ? '0 4px' : undefined,
                          borderRadius: '4px',
                          transform: active ? 'scale(1.06)' : 'scale(1)',
                          WebkitTextStroke:
                            style.strokeWidth > 0 && style.strokeColor !== 'transparent'
                              ? `${Math.max(0.8, style.strokeWidth * 0.28)}px ${style.strokeColor}`
                              : undefined,
                          paintOrder: 'stroke fill',
                        }}
                      >
                        {word}
                      </span>
                    );
                  })}
                </div>
              </div>
            </SpotlightCard>
          );
        })}
      </div>
    </div>
  );
}
