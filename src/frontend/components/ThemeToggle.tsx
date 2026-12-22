"use client";

import { Moon, Sun } from "lucide-react";
import type { Theme } from "@/frontend/lib/types";

type ThemeToggleProps = {
  theme: Theme;
  onToggle: () => void;
  size?: "sm" | "md";
};

export default function ThemeToggle({ theme, onToggle, size = "md" }: ThemeToggleProps) {
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      className={`icon-btn ${size === "sm" ? "icon-btn-sm" : ""}`}
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Light theme" : "Dark theme"}
    >
      {isDark ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
    </button>
  );
}
