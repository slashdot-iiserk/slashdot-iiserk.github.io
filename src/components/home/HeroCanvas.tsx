"use client";

import React, { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { SYMBOL_POOL } from "@/lib/symbols";
import { createNoise3D } from "simplex-noise";

// ============================================================================
// CONFIGURATION: Tweak these variables to easily alter the Canvas aesthetics!
// ============================================================================
export const CONFIG = {
  // 1. Performance & Density
  MAX_SYMBOLS: 600,            // Maximum starting symbol count (target for 1920x1080)
  MIN_SYMBOLS: 200,            // Minimum culling floor for 1920x1080
  DENSITY_FACTOR: 600 / (1920 * 1080), // Target density of particles per pixel
  CULL_RATE: 50,               // Number of symbols removed per lag spike
  FPS_DROP_THRESHOLD_MS: 35,   // If frame processing takes longer than this (sub-30fps)
  SLOW_FRAME_TOLERANCE: 10,    // Consecutive laggy frames before culling triggers

  // 2. Base Symbol Attributes
  GLOBAL_ALPHA_LIMIT: 1,     // Global master opacity cap ensuring text legibility (0.0 - 1.0)
  FONT_SIZE_MIN: 10,
  FONT_SIZE_MAX: 24,
  BASE_OPACITY_MIN: 0.5,       // Minimum native opacity of a particle
  BASE_OPACITY_MAX: 1.0,       // Maximum native opacity of a particle

  // 3. Movement Physics (Brownian & Oscillation)
  BROWNIAN_JITTER: 0.0,        // Disabled to prevent high-frequency subpixel shivering
  OSCILLATION_RADIUS_MIN: 15,  // Slightly larger minimum swing for better motion
  OSCILLATION_RADIUS_MAX: 100,  // Maximum structural swing of the Lissajous orbit
  OSCILLATION_SPEED_MIN: 0.003, // Increased min speed to prevent slow-motion discrete pixel snapping
  OSCILLATION_SPEED_MAX: 0.008, // Increased max speed proportionally


  // 4. Gaussian Ring Visibility (Around Mouse)
  RING_BASE_RADIUS: 160,       // Baseline resting radius of the visible ring
  RING_BREATHE_AMPLITUDE: 20,  // How violently the ring expands and retracts over time
  RING_BREATHE_SPEED: 1.2,     // Speed of the sine wave breathing cycle
  RING_SIGMA: 60,              // The 'width / blur' spread of the ring edge

  // 5. Angular Simplex Noise ("Blobs")
  NOISE_SCALE_ANGULAR: 1.5,    // How 'chunky' the blobs are (higher = more chunks)
  NOISE_SPEED: 0.4,            // How quickly the noise evolves temporally
  NOISE_INTENSITY: 0.9,        // To what extreme the noise deletes the ring (0.0 to 1.0)
};
// ============================================================================


class BackgroundSymbol {
  cx: number;
  cy: number;
  x: number;
  y: number;
  char: string;
  baseSize: number;
  size: number;
  sizeScale: number;
  angle: number;
  radius: number;
  speed: number;
  baseOpacity: number;
  hue: number;         // Random hue across full 0–360 spectrum (HSV x,100,100)

  constructor(width: number, height: number, sizeScale: number = 1) {
    this.cx = Math.random() * width;
    this.cy = Math.random() * height;
    this.x = this.cx;
    this.y = this.cy;
    this.char = SYMBOL_POOL[Math.floor(Math.random() * SYMBOL_POOL.length)];

    this.sizeScale = sizeScale;
    // Abstracting to CONFIG with responsive scale
    this.baseSize = Math.random() * (CONFIG.FONT_SIZE_MAX - CONFIG.FONT_SIZE_MIN) + CONFIG.FONT_SIZE_MIN;
    this.size = this.baseSize * this.sizeScale;
    this.angle = Math.random() * Math.PI * 2;
    this.radius = (Math.random() * (CONFIG.OSCILLATION_RADIUS_MAX - CONFIG.OSCILLATION_RADIUS_MIN) + CONFIG.OSCILLATION_RADIUS_MIN) * this.sizeScale;
    this.speed = Math.random() * (CONFIG.OSCILLATION_SPEED_MAX - CONFIG.OSCILLATION_SPEED_MIN) + CONFIG.OSCILLATION_SPEED_MIN;

    // True Inverse Proportionality: Opacity = k / size
    // Where k = MAX_OPACITY * MIN_SIZE. This yields 1.0 at min font, and naturally scales down as size increases.
    this.baseOpacity = (CONFIG.BASE_OPACITY_MAX * CONFIG.FONT_SIZE_MIN) / (this.baseSize || 1);

    // Full-spectrum vivid color: HSV(x, 100, 100) → HSL(x, 100%, 50%)
    this.hue = Math.random() * 360;
  }

  update(width: number, height: number) {
    this.angle += this.speed;

    // Abstracting to CONFIG
    this.cx += (Math.random() - 0.5) * CONFIG.BROWNIAN_JITTER;
    this.cy += (Math.random() - 0.5) * CONFIG.BROWNIAN_JITTER;

    if (this.cx < -50) this.cx = width + 50;
    if (this.cx > width + 50) this.cx = -50;
    if (this.cy < -50) this.cy = height + 50;
    if (this.cy > height + 50) this.cy = -50;

    this.x = this.cx + Math.cos(this.angle) * this.radius;
    this.y = this.cy + Math.sin(this.angle * 0.8) * this.radius;
  }

  draw(ctx: CanvasRenderingContext2D, mouseX: number, mouseY: number, noise3D: any, time: number, isDark: boolean) {
    const dx = this.x - mouseX;
    const dy = this.y - mouseY;
    const r = Math.sqrt(dx * dx + dy * dy);

    // 1. Angular Noise Abstracted
    const theta = Math.atan2(dy, dx);
    const noiseVal = noise3D(
      Math.cos(theta) * CONFIG.NOISE_SCALE_ANGULAR,
      Math.sin(theta) * CONFIG.NOISE_SCALE_ANGULAR,
      time * CONFIG.NOISE_SPEED
    );

    // Normalization mapping from NOISE_INTENSITY
    const noiseBaseline = 1.0 - CONFIG.NOISE_INTENSITY;
    const normalizedNoise = ((noiseVal + 1) / 2) * CONFIG.NOISE_INTENSITY + noiseBaseline;

    // 2. Gaussian Ring Abstracted (scaled by sizeScale)
    const r0 = (CONFIG.RING_BASE_RADIUS + Math.sin(time * CONFIG.RING_BREATHE_SPEED) * CONFIG.RING_BREATHE_AMPLITUDE) * this.sizeScale;
    const ringSigma = CONFIG.RING_SIGMA * this.sizeScale;
    const gaussianOpacity = Math.exp(-Math.pow(r - r0, 2) / (2 * Math.pow(ringSigma, 2)));

    // 3. Composite Final Opacity
    const finalOpacity = gaussianOpacity * normalizedNoise * this.baseOpacity * CONFIG.GLOBAL_ALPHA_LIMIT;

    if (finalOpacity < 0.01) return;

    // Fix jagged motion by snapping rendering coordinates to physical device pixels.
    // This prevents anti-aliasing shimmering from sub-pixel text rendering.
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const renderX = Math.round(this.x * dpr) / dpr;
    const renderY = Math.round(this.y * dpr) / dpr;

    ctx.save();
    ctx.translate(renderX, renderY);
    ctx.rotate(theta);
    ctx.font = `${this.size}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalAlpha = finalOpacity;
    // Dynamic styling based on the theme (saturated for dark mode, darker/readable for light mode)
    const saturation = isDark ? 100 : 70;
    const lightness = isDark ? 50 : 45;
    ctx.fillStyle = `hsl(${this.hue}, ${saturation}%, ${lightness}%)`;
    ctx.fillText(this.char, 0, 0);
    ctx.restore();
  }
}

export function HeroCanvas({ opacity = 100 }: { opacity?: number } = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();
  const themeRef = useRef(resolvedTheme);

  useEffect(() => {
    themeRef.current = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let symbols: BackgroundSymbol[] = [];

    let width = window.innerWidth;
    let height = window.innerHeight;

    let maxSymbols = CONFIG.MAX_SYMBOLS;
    let minSymbols = CONFIG.MIN_SYMBOLS;

    let mouseX = width / 2;
    let mouseY = height / 2;

    const noise3D = createNoise3D();

    const initCanvas = () => {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);

      const sizeScale = Math.min(1.0, Math.max(0.75, Math.min(width, height) / 800));
      const area = width * height;
      const densityBoost = 1 / (sizeScale * sizeScale);
      const baseSymbols = Math.round(area * CONFIG.DENSITY_FACTOR * densityBoost);
      maxSymbols = Math.max(80, Math.min(CONFIG.MAX_SYMBOLS, baseSymbols));
      minSymbols = Math.max(30, Math.min(CONFIG.MIN_SYMBOLS, Math.round(baseSymbols * 0.33)));

      symbols = Array.from({ length: maxSymbols }, () => new BackgroundSymbol(width, height, sizeScale));
    };

    initCanvas();

    const resizeHandler = () => {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);

      const sizeScale = Math.min(1.0, Math.max(0.75, Math.min(width, height) / 800));
      const area = width * height;
      const densityBoost = 1 / (sizeScale * sizeScale);
      const baseSymbols = Math.round(area * CONFIG.DENSITY_FACTOR * densityBoost);
      maxSymbols = Math.max(80, Math.min(CONFIG.MAX_SYMBOLS, baseSymbols));
      minSymbols = Math.max(30, Math.min(CONFIG.MIN_SYMBOLS, Math.round(baseSymbols * 0.33)));

      // Adjust particle count to match new screen density
      if (symbols.length < maxSymbols) {
        const diff = maxSymbols - symbols.length;
        for (let i = 0; i < diff; i++) {
          symbols.push(new BackgroundSymbol(width, height, sizeScale));
        }
      } else if (symbols.length > maxSymbols) {
        symbols.length = maxSymbols;
      }

      symbols.forEach(symbol => {
        symbol.sizeScale = sizeScale;
        symbol.size = symbol.baseSize * sizeScale;
        symbol.radius = (Math.random() * (CONFIG.OSCILLATION_RADIUS_MAX - CONFIG.OSCILLATION_RADIUS_MIN) + CONFIG.OSCILLATION_RADIUS_MIN) * sizeScale;
        if (symbol.cx > width) symbol.cx = Math.random() * width;
        if (symbol.cy > height) symbol.cy = Math.random() * height;
      });
    };

    const mouseMoveHandler = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
    };

    window.addEventListener("resize", resizeHandler);
    window.addEventListener("mousemove", mouseMoveHandler);

    let lastTime = 0;
    let slowFramesTracker = 0;

    const render = (timestamp: number) => {
      const time = timestamp * 0.001;

      if (lastTime > 0) {
        const delta = timestamp - lastTime;
        if (delta > CONFIG.FPS_DROP_THRESHOLD_MS) {
          slowFramesTracker++;
          if (slowFramesTracker > CONFIG.SLOW_FRAME_TOLERANCE && symbols.length > minSymbols) {
            symbols.length -= CONFIG.CULL_RATE;
            slowFramesTracker = 0;
          }
        } else {
          slowFramesTracker = 0;
        }
      }
      lastTime = timestamp;

      ctx.clearRect(0, 0, width, height);

      const isDark = themeRef.current !== "light";
      symbols.forEach(symbol => {
        symbol.update(width, height);
        symbol.draw(ctx, mouseX, mouseY, noise3D, time, isDark);
      });

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", resizeHandler);
      window.removeEventListener("mousemove", mouseMoveHandler);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`absolute inset-0 w-full h-full pointer-events-none opacity-${opacity}`}
      style={{ zIndex: -10 }}
      aria-hidden="true"
    />
  );
}
