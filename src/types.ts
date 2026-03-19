export type ScreenType = 'auth' | 'paste' | 'list' | 'detail' | 'me' | 'resetPassword';
export type PendingStatus = 'parsing' | 'saving' | 'error';

export interface ParsedClip {
  type?: string;
  title?: string;
  summary?: string;
  keywords?: string[];
  extra?: Record<string, unknown>;
}

export interface Clip {
  id: string;
  raw_text: string;
  parsed: ParsedClip;
  created_at: string;
}

export interface PendingClip {
  tempId: string;
  rawText: string;
  status: PendingStatus;
  error?: string;
}
