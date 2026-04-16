import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useApi } from '../useApi';
import { RateLimitError } from '@/infra/httpServerClient';

describe('useApi', () => {
  it('starts with idle state', () => {
    const { result } = renderHook(() => useApi(vi.fn()));

    expect(result.current.data).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.rateLimited).toBe(false);
  });

  it('sets loading then data on success', async () => {
    const apiFn = vi.fn().mockResolvedValue({ id: '1' });
    const { result } = renderHook(() => useApi(apiFn));

    let promise: Promise<unknown>;
    act(() => {
      promise = result.current.execute();
    });

    expect(result.current.loading).toBe(true);

    await act(async () => {
      await promise;
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.data).toEqual({ id: '1' });
    expect(result.current.error).toBeNull();
  });

  it('sets error on failure', async () => {
    const apiFn = vi.fn().mockRejectedValue(new Error('Network error'));
    const { result } = renderHook(() => useApi(apiFn));

    await act(async () => {
      await result.current.execute();
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.data).toBeNull();
    expect(result.current.error?.message).toBe('Network error');
  });

  it('wraps non-Error throws in Error', async () => {
    const apiFn = vi.fn().mockRejectedValue('string error');
    const { result } = renderHook(() => useApi(apiFn));

    await act(async () => {
      await result.current.execute();
    });

    expect(result.current.error?.message).toBe('string error');
  });

  it('passes arguments through to apiFn', async () => {
    const apiFn = vi.fn().mockResolvedValue('ok');
    const { result } = renderHook(() => useApi(apiFn));

    await act(async () => {
      await result.current.execute('arg1', 'arg2');
    });

    expect(apiFn).toHaveBeenCalledWith('arg1', 'arg2');
  });

  it('clears previous error on new execute', async () => {
    const apiFn = vi
      .fn()
      .mockRejectedValueOnce(new Error('first'))
      .mockResolvedValueOnce('ok');

    const { result } = renderHook(() => useApi(apiFn));

    await act(async () => {
      await result.current.execute();
    });
    expect(result.current.error).not.toBeNull();

    await act(async () => {
      await result.current.execute();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.data).toBe('ok');
  });

  it('sets rateLimited flag on RateLimitError', async () => {
    const apiFn = vi.fn().mockRejectedValue(new RateLimitError(5));
    const { result } = renderHook(() => useApi(apiFn));

    await act(async () => {
      await result.current.execute();
    });

    expect(result.current.rateLimited).toBe(true);
    expect(result.current.error).toBeInstanceOf(RateLimitError);
  });

  it('clears rateLimited on successful retry', async () => {
    const apiFn = vi
      .fn()
      .mockRejectedValueOnce(new RateLimitError(5))
      .mockResolvedValueOnce('ok');

    const { result } = renderHook(() => useApi(apiFn));

    await act(async () => {
      await result.current.execute();
    });
    expect(result.current.rateLimited).toBe(true);

    await act(async () => {
      await result.current.execute();
    });
    expect(result.current.rateLimited).toBe(false);
    expect(result.current.error).toBeNull();
  });
});
