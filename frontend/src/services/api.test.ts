import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, resolveApiUrl } from './api';

describe('apiRequest', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('maps API endpoints to static JSON bundles when VITE_STATIC_API is enabled', () => {
    expect(resolveApiUrl('/api/dashboard')).toBe('/api/dashboard');

    vi.stubEnv('VITE_STATIC_API', 'true');
    expect(resolveApiUrl('/api/dashboard')).toBe('/static-api/dashboard.json');
    expect(resolveApiUrl('/api/experiments')).toBe('/static-api/experiments.json');
    expect(resolveApiUrl('/api/exam/summary')).toBe('/static-api/exam/summary.json');
    expect(resolveApiUrl('/api/exam')).toBe('/static-api/exam/index.json');
    expect(resolveApiUrl('/api/modules/structure')).toBe('/static-api/modules/structure.json');
  });

  it('returns parsed data from a successful envelope', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest<{ ok: boolean }>('/api/dashboard')).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/dashboard',
      expect.objectContaining({
        headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
      })
    );
  });

  it('preserves status, code and details on error responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            error: 'NOT_FOUND',
            message: '未找到对应模块。',
            details: { key: 'unknown' },
          }),
          { status: 404, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    const error = await apiRequest('/api/modules/unknown').catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      details: { key: 'unknown' },
    });
  });
});
