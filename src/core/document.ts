// SPDX-License-Identifier: MIT

import type { PrincipleId } from "./principles.ts";

export const verdicts = ["good", "bad", "depends"] as const;
export const themes = ["light", "dark"] as const;
export const layouts = ["side", "around", "cards"] as const;
export const evidenceKinds = ["contrast", "size", "spacing"] as const;

export type Verdict = typeof verdicts[number];
export type Layout = typeof layouts[number];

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

export type Doc = {
  format: "good-design-reasons";
  version: 1;
  title: string;
  image: { width: number; height: number; alt: string; dataUrl?: string };
  marks: Mark[];
  style: { theme: typeof themes[number]; layout: Layout };
};
