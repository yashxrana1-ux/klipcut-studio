import React, { useRef, useState } from 'react';
import gsap from 'gsap';

/**
 * SpotlightCard — React Bits + Vengeance UI Specular Displacement Card
 */
export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(77, 124, 255, 0.16)',
  enableTilt = false,
  onClick,
}) {
  const cardRef = useRef(null);
  const [pos, setPos] = useState({ x: 0, y: 0, opacity: 0 });

  const handleMouseMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setPos({ x, y, opacity: 1 });

    if (enableTilt) {
      const rx = ((y - rect.height / 2) / (rect.height / 2)) * -3.5;
      const ry = ((x - rect.width / 2) / (rect.width / 2)) * 3.5;
      gsap.to(el, {
        rotateX: rx,
        rotateY: ry,
        transformPerspective: 900,
        duration: 0.25,
        ease: 'power2.out',
      });
    }
  };

  const handleMouseLeave = () => {
    setPos((p) => ({ ...p, opacity: 0 }));
    if (enableTilt && cardRef.current) {
      gsap.to(cardRef.current, {
        rotateX: 0,
        rotateY: 0,
        duration: 0.4,
        ease: 'power3.out',
      });
    }
  };

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0b0d] transition-colors ${className}`}
    >
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: pos.opacity,
          background: `radial-gradient(360px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}, transparent 65%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/**
 * MagnetButton — React Bits + MotionSites magnetic pull interaction
 */
export function MagnetButton({
  children,
  className = '',
  strength = 0.26,
  disabled = false,
  onClick,
  type = 'button',
  title,
}) {
  const btnRef = useRef(null);

  const handleMove = (e) => {
    if (disabled || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    gsap.to(btnRef.current, { x: dx, y: dy, duration: 0.25, ease: 'power2.out' });
  };

  const handleLeave = () => {
    if (!btnRef.current) return;
    gsap.to(btnRef.current, { x: 0, y: 0, duration: 0.45, ease: 'elastic.out(1, 0.45)' });
  };

  return (
    <button
      ref={btnRef}
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={className}
    >
      {children}
    </button>
  );
}

/**
 * GlassDock — Vengeance UI floating glass dock navigation
 */
export function GlassDock({ items, activeId, onSelect }) {
  return (
    <nav
      aria-label="Studio workspace views"
      className="inline-flex max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl border border-white/[0.1] bg-[#0b0b0d]/90 p-1 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.65)]"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = activeId === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={`group relative flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-all duration-200 whitespace-nowrap ${
              active
                ? 'bg-[#173FAD] text-white'
                : 'text-[#b4b4b0] hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5 stroke-[1.6]" />
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono-tech ${
                  active ? 'bg-white/20 text-white' : 'bg-white/[0.07] text-[#9a9a96]'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

/**
 * GridBackdrop — Subtle AXON / React Bits architectural hairline grid
 */
export function GridBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-[0.22]"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
        backgroundSize: '48px 48px',
        maskImage: 'radial-gradient(ellipse 80% 70% at 50% 15%, #000 40%, transparent 100%)',
        WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 50% 15%, #000 40%, transparent 100%)',
      }}
    />
  );
}
