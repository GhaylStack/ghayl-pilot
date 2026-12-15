type LocalText = { ar: string; en: string };
export type Review = {
  status: 'ready';
  steps: Array<{text: string; plan: {summary: LocalText; guide: LocalText}}>;
} | {
  status: 'blocked';
  line: number;
  reason: 'invalid' | 'too-many' | 'too-long' | 'empty';
  steps: [];
};
export function previewSequence(text: string): Review;
