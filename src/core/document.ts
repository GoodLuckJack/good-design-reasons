// SPDX-License-Identifier: MIT

import type { PrincipleId } from "./principles.ts";

export const verdicts = ["good", "bad", "depends"] as const;
export const themes = ["light", "dark"] as const;
export const layouts = ["side", "around", "cards"] as const;
export const badgeSizes = ["compact", "medium", "large"] as const;
export const exportScales = [1, 2, 3] as const;
export const evidenceKinds = ["contrast", "size", "spacing"] as const;

export type Verdict = typeof verdicts[number];
export type Layout = typeof layouts[number];
export type BadgeSize = typeof badgeSizes[number];
export type ExportScale = typeof exportScales[number];

export type Region = { x: number; y: number; w: number; h: number };

export type Mark = {
  id: string;
  verdict: Verdict;
  region: Region;
  what: string;
  principle: PrincipleId;
  why: string;
  try?: string;
  evidence?: { kind: typeof evidenceKinds[number]; value: string };
};

export type FigureStyle = {
  theme: typeof themes[number];
  layout: Layout;
  author?: string;
  badgeSize?: BadgeSize;
  exportScale?: ExportScale;
  showLeaders?: boolean;
  showEvidence?: boolean;
  showFooter?: boolean;
};

export type Doc = {
  format: "good-design-reasons";
  version: 1;
  title: string;
  image: { width: number; height: number; alt: string; dataUrl?: string };
  marks: Mark[];
  style: FigureStyle;
};
