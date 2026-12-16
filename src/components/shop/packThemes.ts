import type { CSSProperties } from "react";

export interface PackTheme {
  id: "asian" | "islamic" | "ancient" | "americas" | "european" | "classic";
  base: string;
  deep: string;
  accent: string;
  glow: string;
}

export type PackThemeStyle = CSSProperties & {
  "--pack-a": string;
  "--pack-b": string;
  "--pack-accent": string;
  "--pack-glow": string;
};

const PACK_THEMES: Array<{ pattern: RegExp; theme: PackTheme }> = [
  {
    pattern: /africa|oceania|americas/i,
    theme: {
      id: "americas",
      base: "#6b3517",
      deep: "#1c1610",
      accent: "#f0c971",
      glow: "rgba(219, 150, 65, 0.42)",
    },
  },
  {
    pattern: /islamic/i,
    theme: {
      id: "islamic",
      base: "#0d3935",
      deep: "#061f1d",
      accent: "#e4c16f",
      glow: "rgba(64, 183, 168, 0.38)",
    },
  },
  {
    pattern: /asian/i,
    theme: {
      id: "asian",
      base: "#151c31",
      deep: "#371923",
      accent: "#efc77d",
      glow: "rgba(226, 184, 107, 0.4)",
    },
  },
  {
    pattern: /mediterranean|near east|ancient|egypt|greek|roman/i,
    theme: {
      id: "ancient",
      base: "#59291c",
      deep: "#1c1611",
      accent: "#e7c47c",
      glow: "rgba(214, 158, 92, 0.42)",
    },
  },
  {
    pattern: /europe|american/i,
    theme: {
      id: "european",
      base: "#3d1722",
      deep: "#180f13",
      accent: "#ecd7a4",
      glow: "rgba(210, 168, 110, 0.4)",
    },
  },
];

const FALLBACK_THEME: PackTheme = {
  id: "classic",
  base: "#2b3038",
  deep: "#12151a",
  accent: "#ead8b2",
  glow: "rgba(197, 186, 160, 0.34)",
};

export function getPackTheme(collectionName: string): PackTheme {
  return (
    PACK_THEMES.find(({ pattern }) => pattern.test(collectionName))?.theme ??
    FALLBACK_THEME
  );
}

export function packThemeStyle(theme: PackTheme): PackThemeStyle {
  return {
    "--pack-a": theme.base,
    "--pack-b": theme.deep,
    "--pack-accent": theme.accent,
    "--pack-glow": theme.glow,
  };
}
