"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { flushSync } from "react-dom";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="h-9 w-9" />;
  }

  const toggleTheme = (e: React.MouseEvent) => {
    const isDark = resolvedTheme === "dark";
    const nextTheme = isDark ? "light" : "dark";

    if (!document.startViewTransition) {
      setTheme(nextTheme);
      return;
    }

    // Calculate coordinates from the exact center of the visible Sun/Moon icon
    const button = e.currentTarget as HTMLElement;
    const svgs = Array.from(button.querySelectorAll<SVGElement>("svg"));
    const activeSvg = svgs.find((svg) => {
      const style = window.getComputedStyle(svg);
      return style.display !== "none" && style.visibility !== "hidden";
    }) || button;

    const iconRect = activeSvg.getBoundingClientRect();
    // Use exact CSS pixel center relative to visual viewport
    const xPx = iconRect.left + iconRect.width / 2;
    const yPx = iconRect.top + iconRect.height / 2;

    // --- MOBILE CORRECTION LOGIC ---
    // View Transitions on mobile snapshot the 'large viewport' (100lvh).
    // When the dynamic address bar is visible, window.innerHeight is smaller than 100lvh.
    // The visual viewport is effectively offset within the transition root, so we compensate.
    const measure = document.createElement("div");
    measure.style.height = "100lvh";
    measure.style.position = "fixed";
    measure.style.visibility = "hidden";
    measure.style.pointerEvents = "none";
    document.body.appendChild(measure);
    const lvh = measure.clientHeight || window.innerHeight;
    document.body.removeChild(measure);

    // barHeight is the height of the browser UI that is currently visible
    const barHeight = Math.max(0, lvh - window.innerHeight);

    // Convert to percentages relative to the layout viewport (lvh)
    // This perfectly bypasses browser bugs where the View Transition pseudo-element
    // coordinate space doesn't match the viewport's pixel grid (e.g., DPR scaling bugs)
    const xPercent = (xPx / window.innerWidth) * 100;
    const yPercent = ((yPx + barHeight) / lvh) * 100;

    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    // The pseudo-element's pixel coordinate space is scaled by DPR on high-DPI displays.
    // Multiplying the full viewport diagonal by DPR + buffer guarantees it surpasses all 4 corners.
    const endRadius = Math.ceil(Math.hypot(window.innerWidth, lvh) * Math.max(dpr, 1)) + 100;

    const transition = document.startViewTransition(async () => {
      flushSync(() => {
        setTheme(nextTheme);
      });
    });

    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${xPercent}% ${yPercent}%)`,
            `circle(${endRadius}px at ${xPercent}% ${yPercent}%)`,
          ],
        },
        {
          duration: 1250,
          easing: "ease-in", // Starts slowly and accelerates
          pseudoElement: "::view-transition-new(root)",
        }
      );
    });
  };

  return (
    <button
      onClick={toggleTheme}
      className="p-2 rounded-md hover:bg-black/10 dark:hover:bg-white/10 transition-colors relative z-50 flex items-center justify-center"
      aria-label="Toggle theme"
    >
      <Moon className="h-5 w-5 dark:hidden" />
      <Sun className="h-5 w-5 hidden dark:block" />
    </button>
  );
}