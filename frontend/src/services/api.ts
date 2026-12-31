export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  details?: Record<string, string | number | boolean | null>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: Record<string, string | number | boolean | null>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface DashboardPayload {
  modules: Array<{
    key: string;
    title: string;
    description: string;
    progress: number;
  }>;
}

export interface ModuleSnapshot {
  key: string;
  title: string;
  summary: string;
  status: string;
  metrics: Array<{ label: string; value: string | number }>;
  content: Record<string, unknown>;
}

export function resolveApiUrl(path: string): string {
  if (import.meta.env.VITE_STATIC_API !== 'true') {
    return path;
  }

  const cleanPath = path.split('?')[0];
  if (cleanPath === '/api/dashboard') return '/static-api/dashboard.json';
  if (cleanPath === '/api/experiments') return '/static-api/experiments.json';
  if (cleanPath === '/api/exam/summary') return '/static-api/exam/summary.json';
  if (cleanPath === '/api/exam') return '/static-api/exam/index.json';

  const moduleMatch = /^\/api\/modules\/([^/]+)$/.exec(cleanPath);
  if (moduleMatch) {
    return `/static-api/modules/${moduleMatch[1]}.json`;
  }

  return path;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(resolveApiUrl(path), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });

  const payload = (await response.json().catch(() => ({ success: false }))) as ApiEnvelope<T>;
  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new ApiError(
      payload.message ?? payload.error ?? '请求失败',
      response.status,
      payload.error ?? 'HTTP_ERROR',
      payload.details
    );
  }

  return payload.data;
}

export function fetchDashboard(): Promise<DashboardPayload> {
  return apiRequest<DashboardPayload>('/api/dashboard');
}

export function fetchModuleSnapshot(key: string): Promise<ModuleSnapshot> {
  return apiRequest<ModuleSnapshot>(`/api/modules/${key}`);
}

export function fetchExamSummary<T>(): Promise<T> {
  return apiRequest<T>('/api/exam/summary');
}

export function fetchExamBank<T>(): Promise<T> {
  return apiRequest<T>('/api/exam');
}
