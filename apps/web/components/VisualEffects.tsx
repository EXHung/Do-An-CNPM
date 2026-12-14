'use client';

import { useEffect, useRef } from 'react';

type TrailPoint = {
  x: number;
  y: number;
  born: number;
};

type Sparkle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  rot: number;
  rotSpeed: number;
  twinklePhase: number;
  twinkleSpeed: number;
  isStar: boolean;
  color: string;
  coreWhite: boolean;
};

type BurstRing = {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
};

const SPOTLIGHT_SELECTOR = '.pulse-card, .work-summary button, .kanban-card, .auth-card, .choice, .progress-report';
const TILT_SELECTOR = '.pulse-card, .work-summary button, .choice';
const MAX_TRAIL = 56;
const TRAIL_TTL_MS = 420;
const MAX_SPARKLES = 96;
const MAX_BURSTS = 10;

const DARK_PALETTE = ['#ffffff', '#7ce8ff', '#c4b0ff', '#ffe29a'] as const;
const LIGHT_PALETTE = ['#6044cc', '#2589e8', '#a855f7', '#f59e0b'] as const;

function clearSpotlight(el: HTMLElement | null) {
  if (!el) return;
  el.removeAttribute('data-spot');
  el.style.removeProperty('--mx');
  el.style.removeProperty('--my');
  el.style.removeProperty('--rx');
  el.style.removeProperty('--ry');
}

function drawSparkleStar(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, rotation: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  const inner = radius * 0.11;
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.quadraticCurveTo(inner, -inner, radius, 0);
  ctx.quadraticCurveTo(inner, inner, 0, radius);
  ctx.quadraticCurveTo(-inner, inner, -radius, 0);
  ctx.quadraticCurveTo(-inner, -inner, 0, -radius);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTaperedRibbon(
  ctx: CanvasRenderingContext2D,
  points: TrailPoint[],
  maxWidth: number,
  fillStyle: string | CanvasGradient,
) {
  const count = points.length;
  if (count < 3) return;

  const leftX: number[] = new Array(count);
  const leftY: number[] = new Array(count);
  const rightX: number[] = new Array(count);
  const rightY: number[] = new Array(count);

  for (let i = 0; i < count; i++) {
    const curr = points[i];
    const prev = points[i === 0 ? 0 : i - 1];
    const next = points[i === count - 1 ? count - 1 : i + 1];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 0.001;
    const nx = -dy / len;
    const ny = dx / len;
    const t = i / (count - 1);
    const width = maxWidth * Math.pow(t, 2.6);

    leftX[i] = curr.x + nx * width;
    leftY[i] = curr.y + ny * width;
    rightX[i] = curr.x - nx * width;
    rightY[i] = curr.y - ny * width;
  }

  const head = points[count - 1];
  const beforeHead = points[count - 2];
  const tipAngle = Math.atan2(head.y - beforeHead.y, head.x - beforeHead.x);

  ctx.beginPath();
  ctx.moveTo(leftX[0], leftY[0]);
  for (let i = 1; i < count - 1; i++) {
    const midX = (leftX[i] + leftX[i + 1]) * 0.5;
    const midY = (leftY[i] + leftY[i + 1]) * 0.5;
    ctx.quadraticCurveTo(leftX[i], leftY[i], midX, midY);
  }
  ctx.lineTo(leftX[count - 1], leftY[count - 1]);
  // Semicircular rounded nose cap bulging forward along tipAngle.
  ctx.arc(head.x, head.y, maxWidth, tipAngle + Math.PI / 2, tipAngle - Math.PI / 2, true);
  for (let i = count - 2; i >= 1; i--) {
    const midX = (rightX[i] + rightX[i - 1]) * 0.5;
    const midY = (rightY[i] + rightY[i - 1]) * 0.5;
    ctx.quadraticCurveTo(rightX[i], rightY[i], midX, midY);
  }
  ctx.lineTo(rightX[0], rightY[0]);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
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

    const trail: TrailPoint[] = [];
    const sparkles: Sparkle[] = [];
    const bursts: BurstRing[] = [];

    let headX = width * 0.5;
    let headY = height * 0.5;
    let targetX = headX;
    let targetY = headY;
    let headGlow = 0;
    let headSpin = 0;
    let pointerActive = false;

    let lastMoveX = headX;
    let lastMoveY = headY;
    let lastMoveTime = 0;
    let speedSmoothed = 0;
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

    function pushTrailPoint(x: number, y: number, born: number) {
      if (trail.length >= MAX_TRAIL) trail.shift();
      trail.push({ x, y, born });
    }

    function pushSparkle(spark: Sparkle) {
      if (sparkles.length >= MAX_SPARKLES) sparkles.shift();
      sparkles.push(spark);
    }

    function wake() {
      if (!raf && !reduced) raf = window.requestAnimationFrame(frame);
    }

    function spawnMotionSparkles(x: number, y: number, dx: number, dy: number, speed: number) {
      const palette = darkRef.current ? DARK_PALETTE : LIGHT_PALETTE;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const count = Math.min(5, Math.max(2, Math.floor(speed / 9) + 1));

      for (let i = 0; i < count; i++) {
        const sideOffset = (Math.random() - 0.5) * (9 + Math.min(speed * 0.28, 12));
        const backOffset = 2 + Math.random() * 10;
        const driftBack = 0.25 + Math.random() * 0.95;
        const sideDrift = (Math.random() - 0.5) * 0.72;
        const isStar = Math.random() < 0.45;
        const color = palette[Math.floor(Math.random() * palette.length)];

        pushSparkle({
          x: x - ux * backOffset + nx * sideOffset,
          y: y - uy * backOffset + ny * sideOffset,
          vx: -ux * driftBack + nx * sideDrift,
          vy: -uy * driftBack + ny * sideDrift,
          size: isStar ? 3.4 + Math.random() * 4.2 : 1.0 + Math.random() * 1.7,
          alpha: 0.76 + Math.random() * 0.24,
          decay: isStar ? 0.021 + Math.random() * 0.015 : 0.026 + Math.random() * 0.018,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 0.09,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.17 + Math.random() * 0.14,
          isStar,
          color,
          coreWhite: !darkRef.current && color !== '#ffffff',
        });
      }
    }

    function spawnClickStarburst(x: number, y: number) {
      const palette = darkRef.current ? DARK_PALETTE : LIGHT_PALETTE;
      if (bursts.length >= MAX_BURSTS) bursts.shift();
      bursts.push({ x, y, r: 3, maxR: 26, alpha: 0.55 });

      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.35;
        const velocity = 1.4 + Math.random() * 2.2;
        const isStar = i % 2 === 0;
        const color = palette[i % palette.length];

        pushSparkle({
          x,
          y,
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity,
          size: isStar ? 4.2 + Math.random() * 3.4 : 1.3 + Math.random() * 1.6,
          alpha: 0.95,
          decay: 0.026 + Math.random() * 0.015,
          rot: angle,
          rotSpeed: (Math.random() - 0.5) * 0.12,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.22,
          isStar,
          color,
          coreWhite: !darkRef.current && color !== '#ffffff',
        });
      }
    }

    function frame(now: number) {
      raf = 0;
      if (!ctx || reduced) return;

      ctx.clearRect(0, 0, width, height);
      const isDark = darkRef.current;

      // Remove expired tail points; when cursor rests, trim the oldest point smoothly.
      while (trail.length && now - trail[0].born > TRAIL_TTL_MS) {
        trail.shift();
      }
      const idleMs = now - lastMoveTime;
      if (idleMs > 90) {
        if (trail.length > 0) trail.shift();
        headGlow *= 0.88;
        speedSmoothed *= 0.86;
      } else {
        headGlow = Math.max(headGlow * 0.96, pointerActive ? 0.72 : 0);
      }

      headX += (targetX - headX) * 0.45;
      headY += (targetY - headY) * 0.45;
      headSpin += 0.035;

      const prevComposite = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = isDark ? 'lighter' : 'source-over';

      // Layer 1: Feathered 3-layer normal-vector tapered comet ribbon with rounded nose cap.
      if (trail.length >= 2) {
        const spine = [...trail, { x: headX, y: headY, born: now }];
        if (spine.length >= 3) {
          const tailPt = spine[0];
          const headPt = spine[spine.length - 1];
          if (Math.hypot(headPt.x - tailPt.x, headPt.y - tailPt.y) > 1.5) {
            const coreTip = Math.min(2.4, 1.5 + speedSmoothed * 0.04) * Math.max(0.35, headGlow);

            // 1a. Outer dreamy mist ribbon
            const mistGrad = ctx.createLinearGradient(tailPt.x, tailPt.y, headPt.x, headPt.y);
            if (isDark) {
              mistGrad.addColorStop(0, 'rgba(116, 88, 255, 0)');
              mistGrad.addColorStop(0.55, 'rgba(154, 128, 255, 0.14)');
              mistGrad.addColorStop(1, 'rgba(88, 222, 255, 0.24)');
            } else {
              mistGrad.addColorStop(0, 'rgba(96, 68, 204, 0)');
              mistGrad.addColorStop(0.55, 'rgba(139, 92, 246, 0.12)');
              mistGrad.addColorStop(1, 'rgba(56, 189, 248, 0.20)');
            }
            drawTaperedRibbon(ctx, spine, Math.min(11, coreTip * 5.0), mistGrad);

            // 1b. Middle cosmic plasma ribbon
            const plasmaGrad = ctx.createLinearGradient(tailPt.x, tailPt.y, headPt.x, headPt.y);
            if (isDark) {
              plasmaGrad.addColorStop(0, 'rgba(155, 130, 255, 0)');
              plasmaGrad.addColorStop(0.55, 'rgba(130, 224, 255, 0.36)');
              plasmaGrad.addColorStop(1, 'rgba(235, 250, 255, 0.62)');
            } else {
              plasmaGrad.addColorStop(0, 'rgba(96, 68, 204, 0)');
              plasmaGrad.addColorStop(0.45, 'rgba(124, 58, 237, 0.32)');
              plasmaGrad.addColorStop(0.8, 'rgba(14, 165, 233, 0.56)');
              plasmaGrad.addColorStop(1, 'rgba(99, 102, 241, 0.72)');
            }
            drawTaperedRibbon(ctx, spine, Math.min(5.2, coreTip * 2.2), plasmaGrad);

            // 1c. Inner incandescent filament spine
            const coreGrad = ctx.createLinearGradient(tailPt.x, tailPt.y, headPt.x, headPt.y);
            if (isDark) {
              coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
              coreGrad.addColorStop(0.6, 'rgba(225, 248, 255, 0.6)');
              coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0.98)');
            } else {
              coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
              coreGrad.addColorStop(0.55, 'rgba(240, 249, 255, 0.65)');
              coreGrad.addColorStop(1, 'rgba(255, 253, 245, 0.98)');
            }
            drawTaperedRibbon(ctx, spine, coreTip * 0.85, coreGrad);
          }
        }
      }

      // Layer 2: Radiant needle-sharp 4-point star head.
      if (headGlow > 0.03) {
        const coronaRadius = 22 * headGlow;
        const corona = ctx.createRadialGradient(headX, headY, 0, headX, headY, coronaRadius);
        if (isDark) {
          corona.addColorStop(0, `rgba(255, 255, 255, ${(0.45 * headGlow).toFixed(3)})`);
          corona.addColorStop(0.32, `rgba(124, 232, 255, ${(0.25 * headGlow).toFixed(3)})`);
          corona.addColorStop(0.68, `rgba(181, 160, 255, ${(0.1 * headGlow).toFixed(3)})`);
          corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else {
          corona.addColorStop(0, `rgba(255, 255, 255, ${(0.48 * headGlow).toFixed(3)})`);
          corona.addColorStop(0.32, `rgba(109, 74, 255, ${(0.24 * headGlow).toFixed(3)})`);
          corona.addColorStop(0.68, `rgba(56, 189, 248, ${(0.1 * headGlow).toFixed(3)})`);
          corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
        }
        ctx.fillStyle = corona;
        ctx.beginPath();
        ctx.arc(headX, headY, coronaRadius, 0, Math.PI * 2);
        ctx.fill();

        const starRadius = (11 + Math.min(speedSmoothed * 0.22, 7)) * headGlow;
        ctx.globalAlpha = Math.min(1, headGlow * 0.96);
        ctx.fillStyle = isDark ? '#aaf2ff' : '#6d4aff';
        drawSparkleStar(ctx, headX, headY, starRadius, headSpin);

        if (!isDark) {
          ctx.fillStyle = '#fff9e6';
          drawSparkleStar(ctx, headX, headY, starRadius * 0.72, headSpin);
        }

        ctx.fillStyle = '#ffffff';
        drawSparkleStar(ctx, headX, headY, starRadius * 0.52, headSpin + Math.PI / 4);

        ctx.beginPath();
        ctx.arc(headX, headY, Math.max(1.4, 2.4 * headGlow), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Layer 3: Trailing stardust & twinkling needle-sharp 4-point star sparkles.
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vx *= 0.96;
        sp.vy = sp.vy * 0.96 + 0.014;
        sp.rot += sp.rotSpeed;
        sp.twinklePhase += sp.twinkleSpeed;
        sp.alpha -= sp.decay;

        if (sp.alpha <= 0.02) {
          sparkles.splice(i, 1);
          continue;
        }

        const twinkle = sp.isStar ? 0.55 + 0.45 * Math.sin(sp.twinklePhase) : 1;
        const drawAlpha = Math.max(0, Math.min(1, sp.alpha * twinkle));

        ctx.globalAlpha = drawAlpha;
        ctx.fillStyle = sp.color;
        if (sp.isStar) {
          drawSparkleStar(ctx, sp.x, sp.y, sp.size, sp.rot);
          if (sp.coreWhite) {
            ctx.fillStyle = '#ffffff';
            drawSparkleStar(ctx, sp.x, sp.y, sp.size * 0.48, sp.rot);
          }
        } else {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Layer 4: Subtle compact click starburst ring.
      for (let i = bursts.length - 1; i >= 0; i--) {
        const burst = bursts[i];
        const progress = Math.min(1, burst.r / burst.maxR);
        const fade = Math.pow(1 - progress, 1.5) * burst.alpha;
        if (fade <= 0.015 || burst.r >= burst.maxR) {
          bursts.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = fade;
        ctx.strokeStyle = isDark ? '#a8ecff' : '#6044cc';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(burst.x, burst.y, burst.r, 0, Math.PI * 2);
        ctx.stroke();
        burst.r += 1.65 * (0.55 + 0.45 * (1 - progress));
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = prevComposite;

      if (trail.length > 0 || sparkles.length > 0 || bursts.length > 0 || headGlow >= 0.01) {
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
      pointerActive = e.pointerType !== 'touch';

      updateCardSpotlight(e);

      const firstMove = lastMoveTime === 0;
      const dx = firstMove ? 0 : e.clientX - lastMoveX;
      const dy = firstMove ? 0 : e.clientY - lastMoveY;
      const dist = Math.hypot(dx, dy);
      const dt = Math.max(8, now - lastMoveTime);
      const instantSpeed = firstMove ? 0 : Math.min(48, (dist / dt) * 16);
      speedSmoothed = speedSmoothed * 0.55 + instantSpeed * 0.45;

      if (firstMove) {
        headX = e.clientX;
        headY = e.clientY;
      }

      targetX = e.clientX;
      targetY = e.clientY;
      headGlow = Math.min(1, Math.max(headGlow, 0.62) + 0.35 + instantSpeed * 0.02);

      // Keep long sweeping arcs intact by only subdividing jumps > 18px.
      const steps = firstMove || dist <= 18 ? 1 : Math.min(2, Math.floor(dist / 18) + 1);
      for (let s = 1; s <= steps; s++) {
        const f = s / steps;
        pushTrailPoint(lastMoveX + dx * f, lastMoveY + dy * f, now);
      }

      if (dist >= 4) {
        spawnMotionSparkles(e.clientX, e.clientY, dx, dy, instantSpeed);
      }

      lastMoveX = e.clientX;
      lastMoveY = e.clientY;
      lastMoveTime = now;
      wake();
    }

    function onPointerDown(e: PointerEvent) {
      if (reduced) return;
      pointerActive = e.pointerType !== 'touch';
      targetX = e.clientX;
      targetY = e.clientY;
      if (lastMoveTime === 0) {
        headX = e.clientX;
        headY = e.clientY;
        lastMoveX = e.clientX;
        lastMoveY = e.clientY;
      }
      lastMoveTime = performance.now();
      headGlow = 1;
      spawnClickStarburst(e.clientX, e.clientY);
      wake();
    }

    function onPointerLeave() {
      pointerActive = false;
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
        trail.length = 0;
        sparkles.length = 0;
        bursts.length = 0;
        headGlow = 0;
        speedSmoothed = 0;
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
      <canvas ref={canvasRef} className="orbit-meteor-canvas" aria-hidden="true" data-fx="meteor" />
    </>
  );
}
