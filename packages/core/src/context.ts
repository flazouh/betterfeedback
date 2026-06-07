export type RequestContext = {
  requestId?: string;
  now?: Date;
  signal?: AbortSignal;
  headers?: Headers | Record<string, string | string[] | undefined>;
  metadata?: Record<string, unknown>;
};

