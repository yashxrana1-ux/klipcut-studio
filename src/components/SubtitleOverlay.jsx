import React from 'react';

export function SubtitleOverlay({
  currentTime,
  captions,
  style,
  fontSizeScale = 1,
  posYPercent = 76,
  textCase = 'inherit',
  maxWordsPerLine = 4,
  customActiveColor = '',
}) {
  const activeCap = captions.find((c) => currentTime >= c.start && currentTime <= c.end);
  if (!activeCap || !style) return null;

  const words = activeCap.words?.length
    ? activeCap.words
    : activeCap.text.split(/\s+/).map((t) => ({ text: t, start: activeCap.start, end: activeCap.end }));

  const lines = [];
  for (let i = 0; i < words.length; i += maxWordsPerLine) {
    lines.push(words.slice(i, i + maxWordsPerLine));
  }

  const animClass =
    style.animation === 'bounce'
      ? 'anim-sub-bounce'
      : style.animation === 'slide'
        ? 'anim-sub-slide'
        : style.animation === 'blur'
          ? 'anim-sub-blur'
          : 'anim-sub-pop';

  const applyCase = (txt) => {
    const mode = textCase === 'inherit' ? style.textTransform : textCase;
    if (mode === 'uppercase') return txt.toUpperCase();
    if (mode === 'lowercase') return txt.toLowerCase();
    return txt;
  };

  const activeWordColor = customActiveColor || style.activeColor;
  const computedFontSize = `${(1.15 * fontSizeScale).toFixed(2)}rem`;

  return (
    <div
      className="pointer-events-none absolute inset-x-3 z-20 flex flex-col items-center justify-center text-center"
      style={{ top: `${posYPercent}%`, transform: 'translateY(-50%)' }}
    >
      <div key={activeCap.id} className={`flex flex-col items-center gap-1 ${animClass}`}>
        {lines.map((lineWords, lIdx) => (
          <div
            key={lIdx}
            className="inline-flex flex-wrap items-center justify-center gap-x-1.5"
            style={{
              fontFamily: style.fontFamily,
              fontWeight: style.fontWeight,
              fontStyle: style.fontStyle,
              fontSize: computedFontSize,
              letterSpacing: style.letterSpacing,
              lineHeight: 1.25,
              backgroundColor: style.bgColor !== 'transparent' ? style.bgColor : undefined,
              padding:
                style.bgColor !== 'transparent'
                  ? `${style.paddingY}px ${style.paddingX}px`
                  : undefined,
              borderRadius: style.borderRadius ? `${style.borderRadius}px` : undefined,
              boxShadow: style.shadow !== 'none' ? style.shadow : undefined,
              backdropFilter: style.id === 'reels-glass' ? 'blur(12px)' : undefined,
            }}
          >
            {lineWords.map((w, wIdx) => {
              const isActive = currentTime >= w.start && currentTime <= w.end;
              return (
                <span
                  key={`${wIdx}-${w.text}`}
                  className="inline-block transition-transform duration-100"
                  style={{
                    color: isActive ? activeWordColor : style.baseColor,
                    backgroundColor:
                      isActive && style.activeBgColor !== 'transparent'
                        ? style.activeBgColor
                        : undefined,
                    padding:
                      isActive && style.activeBgColor !== 'transparent' ? '1px 6px' : undefined,
                    borderRadius:
                      isActive && style.activeBgColor !== 'transparent'
                        ? `${Math.min(style.borderRadius || 6, 8)}px`
                        : undefined,
                    transform: isActive ? 'scale(1.07)' : 'scale(1)',
                    WebkitTextStroke:
                      style.strokeWidth > 0 && style.strokeColor !== 'transparent'
                        ? `${Math.max(1, style.strokeWidth * 0.38)}px ${style.strokeColor}`
                        : undefined,
                    paintOrder: 'stroke fill',
                  }}
                >
                  {applyCase(w.text)}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
