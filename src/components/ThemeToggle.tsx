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
    // Use exact CSS pixel center
    const xPx = iconRect.left + iconRect.width / 2;
    const yPx = iconRect.top + iconRect.height / 2;
    
    // Convert to percentages relative to viewport
    // This perfectly bypasses browser bugs where the View Transition pseudo-element
    // coordinate space doesn't match the viewport's pixel grid (e.g., DPR scaling bugs)
    const xPercent = (xPx / window.innerWidth) * 100;
    const yPercent = (yPx / window.innerHeight) * 100;

    const endRadius = Math.hypot(
      Math.max(xPx, window.innerWidth - xPx),
      Math.max(yPx, window.innerHeight - yPx)
    );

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
          duration: 1000,
          easing: "ease-in-out",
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