'use client';

import { useEffect, useRef } from 'react';

type Ripple = {
  x: number;
  y: number;
  r: number;
  maxR: number;
  speed: number;
  alpha: number;
  lineWidth: number;
  hueShift: number;
  secondary: boolean;
};

type TrailPoint = {
  x: number;
  y: number;
  born: number;
};

type Droplet = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  cyan: boolean;
};

const SPOTLIGHT_SELECTOR = '.pulse-card, .work-summary button, .kanban-card, .auth-card, .choice, .progress-report';
const TILT_SELECTOR = '.pulse-card, .work-summary button, .choice';
const MAX_RIPPLES = 32;
const MAX_TRAIL = 18;
const TRAIL_TTL_MS = 420;
const MAX_DROPLETS = 28;

function clearSpotlight(el: HTMLElement | null) {
  if (!el) return;
  el.removeAttribute('data-spot');
  el.style.removeProperty('--mx');
  el.style.removeProperty('--my');
  el.style.removeProperty('--rx');
  el.style.removeProperty('--ry');
}

export function VisualEffects({ dark }: { dark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const darkRef = useRef(dark);

  useEffect(() => {
    darkRef.current = dark;
  }, [dark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = motionQuery.matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const ripples: Ripple[] = [];
    const trail: TrailPoint[] = [];
    const droplets: Droplet[] = [];

    let glowX = width * 0.5;
    let glowY = height * 0.5;
    let targetX = glowX;
    let targetY = glowY;
    let glowAlpha = 0;
    let pointerInside = false;

    let lastSpawnX = -999;
    let lastSpawnY = -999;
    let lastSpawnTime = 0;
    let lastMoveX = 0;
    let lastMoveY = 0;
    let lastMoveTime = 0;
    let raf = 0;
    let activeCard: HTMLElement | null = null;

    function syncSize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (!canvas || !ctx) return;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function pushRipple(ripple: Ripple) {
      if (ripples.length >= MAX_RIPPLES) ripples.shift();
      ripples.push(ripple);
    }

    function spawnSplash(x: number, y: number) {
      const isDark = darkRef.current;
      pushRipple({
        x,
        y,
        r: 6,
        maxR: 118,
        speed: 2.35,
        alpha: isDark ? 0.52 : 0.42,
        lineWidth: 2.1,
        hueShift: 0.35,
        secondary: true,
      });
      pushRipple({
        x,
        y,
        r: 2,
        maxR: 74,
        speed: 1.75,
        alpha: isDark ? 0.44 : 0.34,
        lineWidth: 1.5,
        hueShift: 0.75,
        secondary: false,
      });
      for (let i = 0; i < 6; i++) {
        if (droplets.length >= MAX_DROPLETS) droplets.shift();
        const angle = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.45;
        const velocity = 1.1 + Math.random() * 1.9;
        droplets.push({
          x,
          y,
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity,
          size: 1.6 + Math.random() * 1.4,
          alpha: isDark ? 0.72 : 0.58,
          cyan: i % 2 === 0,
        });
      }
    }

    function wake() {
      if (!raf && !reduced) raf = window.requestAnimationFrame(frame);
    }

    function frame(now: number) {
      raf = 0;
      if (!ctx || reduced) return;

      ctx.clearRect(0, 0, width, height);
      const isDark = darkRef.current;

      // Prune expired trail points.
      while (trail.length && now - trail[0].born > TRAIL_TTL_MS) {
        trail.shift();
      }

      // Smooth cursor light halo.
      glowX += (targetX - glowX) * 0.16;
      glowY += (targetY - glowY) * 0.16;
      const goalAlpha = pointerInside ? (isDark ? 0.14 : 0.09) : 0;
      glowAlpha += (goalAlpha - glowAlpha) * 0.12;

      if (glowAlpha > 0.004) {
        const halo = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, 125);
        halo.addColorStop(0, isDark ? `rgba(124, 224, 248, ${glowAlpha})` : `rgba(88, 72, 212, ${glowAlpha})`);
        halo.addColorStop(0.55, isDark ? `rgba(181, 160, 255, ${glowAlpha * 0.55})` : `rgba(56, 185, 206, ${glowAlpha * 0.55})`);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(glowX, glowY, 125, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fluid caustic wake ribbon along recent pointer path.
      if (trail.length >= 2) {
        const first = trail[0];
        const last = trail[trail.length - 1];
        const wakeGrad = ctx.createLinearGradient(first.x, first.y, last.x, last.y);
        wakeGrad.addColorStop(0, isDark ? 'rgba(181, 160, 255, 0)' : 'rgba(96, 68, 204, 0)');
        wakeGrad.addColorStop(0.5, isDark ? 'rgba(86, 220, 242, 0.22)' : 'rgba(37, 168, 190, 0.18)');
        wakeGrad.addColorStop(1, isDark ? 'rgba(205, 190, 255, 0.34)' : 'rgba(96, 68, 204, 0.28)');

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const prev = trail[i - 1];
          const curr = trail[i];
          const life = Math.max(0, 1 - (now - curr.born) / TRAIL_TTL_MS);
          const midX = (prev.x + curr.x) * 0.5;
          const midY = (prev.y + curr.y) * 0.5;
          ctx.strokeStyle = wakeGrad;
          ctx.globalAlpha = life;
          ctx.lineWidth = 1.2 + life * 4.2;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Expanding water ripples with caustic glow and specular highlights.
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const progress = Math.min(1, rp.r / rp.maxR);
        const fade = Math.pow(1 - progress, 1.55) * rp.alpha;

        if (fade <= 0.008 || rp.r >= rp.maxR) {
          ripples.splice(i, 1);
          continue;
        }

        // Fast translucent caustic aura stroke beneath the primary wave crest.
        ctx.strokeStyle = isDark
          ? `rgba(86, 220, 242, ${(fade * 0.16).toFixed(3)})`
          : `rgba(37, 168, 190, ${(fade * 0.16).toFixed(3)})`;
        ctx.lineWidth = Math.max(4, rp.lineWidth * 4.5);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();

        const primaryColor = isDark
          ? rp.hueShift > 0.5
            ? `rgba(86, 220, 242, ${fade.toFixed(3)})`
            : `rgba(181, 160, 255, ${fade.toFixed(3)})`
          : rp.hueShift > 0.5
            ? `rgba(37, 168, 190, ${fade.toFixed(3)})`
            : `rgba(96, 68, 204, ${fade.toFixed(3)})`;

        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = Math.max(0.65, rp.lineWidth * (1 - progress * 0.45));
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();

        // Specular crest highlight catching surface light.
        ctx.strokeStyle = isDark
          ? `rgba(232, 249, 255, ${(fade * 0.65).toFixed(3)})`
          : `rgba(255, 255, 255, ${(fade * 0.8).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.55, rp.lineWidth * 0.55);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, -2.5, -0.5);
        ctx.stroke();

        if (rp.secondary && rp.r > 14) {
          ctx.strokeStyle = isDark
            ? `rgba(181, 160, 255, ${(fade * 0.46).toFixed(3)})`
            : `rgba(96, 68, 204, ${(fade * 0.36).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.5, rp.lineWidth * 0.55);
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r * 0.68, 0, Math.PI * 2);
          ctx.stroke();
        }

        rp.r += rp.speed * (0.45 + 0.55 * (1 - progress));
      }

      // Water splash droplets.
      for (let i = droplets.length - 1; i >= 0; i--) {
        const drop = droplets[i];
        drop.x += drop.vx;
        drop.y += drop.vy;
        drop.vx *= 0.94;
        drop.vy *= 0.94;
        drop.alpha *= 0.92;
        if (drop.alpha <= 0.02) {
          droplets.splice(i, 1);
          continue;
        }
        ctx.fillStyle = drop.cyan
          ? isDark
            ? `rgba(120, 232, 255, ${drop.alpha.toFixed(3)})`
            : `rgba(37, 168, 190, ${drop.alpha.toFixed(3)})`
          : isDark
            ? `rgba(196, 178, 255, ${drop.alpha.toFixed(3)})`
            : `rgba(96, 68, 204, ${drop.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(drop.x, drop.y, drop.size, 0, Math.PI * 2);
        ctx.fill();
      }

      if (ripples.length > 0 || droplets.length > 0 || trail.length > 0 || glowAlpha >= 0.005) {
        raf = window.requestAnimationFrame(frame);
      }
    }

    function updateCardSpotlight(e: PointerEvent) {
      if (reduced || e.pointerType !== 'mouse' || e.buttons !== 0) return;
      const surface = (e.target as Element | null)?.closest<HTMLElement>(SPOTLIGHT_SELECTOR) ?? null;
      if (activeCard && activeCard !== surface) {
        clearSpotlight(activeCard);
      }
      activeCard = surface;
      if (!surface) return;

      const rect = surface.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      surface.setAttribute('data-spot', 'true');
      surface.style.setProperty('--mx', `${x.toFixed(1)}px`);
      surface.style.setProperty('--my', `${y.toFixed(1)}px`);

      if (surface.matches(TILT_SELECTOR)) {
        const rx = ((0.5 - y / rect.height) * 5).toFixed(2);
        const ry = ((x / rect.width - 0.5) * 5).toFixed(2);
        surface.style.setProperty('--rx', `${rx}deg`);
        surface.style.setProperty('--ry', `${ry}deg`);
      }
    }

    function onPointerMove(e: PointerEvent) {
      if (reduced) return;
      const now = performance.now();
      pointerInside = e.pointerType !== 'touch';
      targetX = e.clientX;
      targetY = e.clientY;

      updateCardSpotlight(e);

      if (trail.length >= MAX_TRAIL) trail.shift();
      trail.push({ x: e.clientX, y: e.clientY, born: now });

      const dt = Math.max(8, now - lastMoveTime);
      const stepDist = Math.hypot(e.clientX - lastMoveX, e.clientY - lastMoveY);
      const speed = Math.min(48, (stepDist / dt) * 16);
      lastMoveX = e.clientX;
      lastMoveY = e.clientY;
      lastMoveTime = now;

      const distFromSpawn = Math.hypot(e.clientX - lastSpawnX, e.clientY - lastSpawnY);
      const sinceSpawn = now - lastSpawnTime;
      if (distFromSpawn >= 18 || (sinceSpawn >= 70 && distFromSpawn >= 6)) {
        const isDark = darkRef.current;
        const touchScale = e.pointerType === 'touch' ? 0.75 : 1;
        pushRipple({
          x: e.clientX,
          y: e.clientY,
          r: 4,
          maxR: (56 + Math.min(speed * 1.4, 72)) * touchScale,
          speed: 1.35 + Math.min(speed * 0.04, 1.35),
          alpha: (isDark ? 0.42 : 0.34) * touchScale,
          lineWidth: 1.4 + Math.min(speed * 0.025, 1.2),
          hueShift: (ripples.length % 3) / 2,
          secondary: true,
        });
        lastSpawnX = e.clientX;
        lastSpawnY = e.clientY;
        lastSpawnTime = now;
      }

      wake();
    }

    function onPointerDown(e: PointerEvent) {
      if (reduced) return;
      pointerInside = e.pointerType !== 'touch';
      targetX = e.clientX;
      targetY = e.clientY;
      spawnSplash(e.clientX, e.clientY);
      wake();
    }

    function onPointerLeave() {
      pointerInside = false;
      clearSpotlight(activeCard);
      activeCard = null;
      wake();
    }

    function onDragStart() {
      clearSpotlight(activeCard);
      activeCard = null;
    }

    function onMotionChange(e: MediaQueryListEvent) {
      reduced = e.matches;
      if (reduced) {
        if (raf) {
          window.cancelAnimationFrame(raf);
          raf = 0;
        }
        ripples.length = 0;
        trail.length = 0;
        droplets.length = 0;
        glowAlpha = 0;
        clearSpotlight(activeCard);
        activeCard = null;
        if (ctx) ctx.clearRect(0, 0, width, height);
      }
    }

    syncSize();
    window.addEventListener('resize', syncSize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('dragstart', onDragStart);
    document.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('blur', onPointerLeave);
    motionQuery.addEventListener('change', onMotionChange);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncSize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('dragstart', onDragStart);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      motionQuery.removeEventListener('change', onMotionChange);
      clearSpotlight(activeCard);
      activeCard = null;
    };
  }, []);

  return (
    <>
      <div className="orbit-ambient-bg" aria-hidden="true">
        <span className="orbit-orb orbit-orb-a" />
        <span className="orbit-orb orbit-orb-b" />
        <span className="orbit-orb orbit-orb-c" />
      </div>
      <canvas ref={canvasRef} className="orbit-water-canvas" aria-hidden="true" data-fx="water" />
    </>
  );
}
