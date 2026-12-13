import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Scissors } from 'lucide-react';

/**
 * 3D Perspective Studio Intro Sequence — always clears automatically + Skip button + 2.4s failsafe.
 */
export function IntroOverlay({ onComplete }) {
  const rootRef = useRef(null);
  const cardRef = useRef(null);
  const barRef = useRef(null);
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (rootRef.current) {
      gsap.to(rootRef.current, {
        opacity: 0,
        duration: 0.35,
        ease: 'power2.out',
        onComplete: () => onComplete?.(),
      });
    } else {
      onComplete?.();
    }
  };

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      finish();
      return;
    }

    const failsafe = setTimeout(finish, 2400);

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ onComplete: finish });
      tl.fromTo(
        cardRef.current,
        { rotateX: 28, rotateY: -12, scale: 0.88, opacity: 0, z: -120 },
        { rotateX: 0, rotateY: 0, scale: 1, opacity: 1, z: 0, duration: 0.65, ease: 'power3.out' }
      )
        .fromTo(
          barRef.current,
          { scaleX: 0 },
          { scaleX: 1, duration: 0.75, ease: 'power2.inOut', transformOrigin: 'left center' },
          '-=0.25'
        )
        .to(cardRef.current, {
          scale: 1.04,
          rotateX: -8,
          opacity: 0,
          duration: 0.35,
          ease: 'power2.in',
        });
    }, rootRef);

    return () => {
      clearTimeout(failsafe);
      ctx.revert();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050505]"
      style={{ perspective: '1200px' }}
    >
      <div
        ref={cardRef}
        className="flex flex-col items-center gap-5 rounded-2xl border border-white/[0.1] bg-[#0b0b0d] px-10 py-8 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#173FAD] text-white">
          <Scissors className="h-6 w-6 stroke-[1.75]" />
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-[#ececea]">
            KlipCut Studio
          </h1>
          <p className="mt-1 text-xs text-[#9a9a96]">
            Long-form to viral short-form editor
          </p>
        </div>
        <div className="h-1 w-48 overflow-hidden rounded-full bg-white/[0.08]">
          <div ref={barRef} className="h-full w-full bg-[#4d7cff]" />
        </div>
      </div>

      <button
        type="button"
        onClick={finish}
        className="mt-6 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3.5 py-1.5 text-xs text-[#b4b4b0] transition-colors hover:bg-white/[0.09] hover:text-white"
      >
        Skip intro
      </button>
    </div>
  );
}
