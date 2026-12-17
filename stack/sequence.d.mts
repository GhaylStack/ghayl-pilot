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

export function searchCommands(query?: string): LocalText[];
export function appendCommand(text: string, command: string): string | null;
export function rehearse(text: string): Array<{
  app: 'browser' | 'calculator' | 'files' | 'downloads';
  tab: number;
  zoom: number;
  position: number;
}>;
