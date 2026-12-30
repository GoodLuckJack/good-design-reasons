// SPDX-License-Identifier: MIT

import type { Doc } from "./document.ts";
import { validateDocument } from "./validation.ts";

export type Workspace = {
  format: "good-design-reasons-comparison";
  version: 1;
  before: Doc;
  after?: Doc;
};

export function parseWorkspace(value: unknown): Workspace {
  if (value && typeof value === "object" && "format" in value && value.format === "good-design-reasons-comparison") {
    if (!("version" in value) || value.version !== 1 || !("before" in value) ||
      Object.keys(value).some(key => !["format", "version", "before", "after"].includes(key))) {
      throw new Error("Expected a version 1 comparison.");
    }
    return workspace(figure(value.before), "after" in value ? figure(value.after) : undefined);
  }
  return workspace(figure(value));
}

function figure(value: unknown): Doc {
  const result = validateDocument(value);
  if (result.ok) return result.doc;
  const error = result.errors[0];
  throw new Error(`${error.path || "/"}: ${error.message}`);
}

export function workspace(before: Doc, after?: Doc): Workspace {
  return { format: "good-design-reasons-comparison", version: 1, before, ...(after ? { after } : {}) };
}

export function createHistory<T>(initial: T) {
  let current = initial;
  let previous: T[] = [];
  let following: T[] = [];
  return {
    get current() { return current; },
    get canUndo() { return previous.length > 0; },
    get canRedo() { return following.length > 0; },
    commit(value: T) {
      previous = [...previous.slice(-29), current];
      current = value;
      following = [];
    },
    undo() {
      if (!previous.length) return;
      following.push(current);
      current = previous.pop()!;
    },
    redo() {
      if (!following.length) return;
      previous.push(current);
      current = following.pop()!;
    },
    reset(value: T) {
      current = value;
      previous = [];
      following = [];
    },
  };
}
