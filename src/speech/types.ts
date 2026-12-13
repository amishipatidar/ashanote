import type { Lang } from '../nlu/types';

export type ListenStatus = 'ok' | 'no-speech' | 'error' | 'aborted' | 'denied' | 'unsupported' | 'network';

export interface ListenResult {
  status: ListenStatus;
  transcript: string;
  /** 0..1 from the recogniser; -1 when the recogniser does not report it. */
  confidence: number;
  viaTap?: boolean;
  /** Undefined for recognizers without detection, null when detection needs a worker's choice. */
  detectedLanguage?: Lang | null;
}

export interface ListenOptions {
  lang: string;
  continuous: boolean;
  maxMs: number;
  /** Stop after this much silence once speech has started. */
  silenceMs: number;
  onInterim: (text: string) => void;
}

export interface Recognizer {
  readonly kind: 'live' | 'demo';
  listen(opts: ListenOptions): Promise<ListenResult>;
  /** Finish now and return what was heard so far. */
  stop(): void;
  /** Cancel; resolves the pending listen with status 'aborted'. */
  abort(): void;
}
