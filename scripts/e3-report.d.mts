export type E3Event = { type: string; event?: string; sid?: string; ref?: string; at: string; tool?: string; [k: string]: unknown };
export function parseLine(line: string): E3Event | null;
export function median(values: number[]): number | null;
export function analyze(lines: string[]): {
  summary: Record<string, { sessions: number; reachedOfficialStep: number; medianSeconds: number | null }>;
  mcpCalls: Record<string, number>;
  unsessioned: number;
};
