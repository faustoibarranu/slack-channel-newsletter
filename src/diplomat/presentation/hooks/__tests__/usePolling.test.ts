import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePolling } from '../usePolling';
import { RateLimitError } from '@/infra/httpServerClient';

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('usePolling', () => {
  it('fetches immediately on mount', async () => {
    const fetcher = vi.fn().mockResolvedValue({ count: 1 });

    const { result } = renderHook(() =>
      usePolling({ fetcher, interval: 5000 }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(result.current.data).toEqual({ count: 1 });
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.stopped).toBe(false);
  });

  it('polls at the configured interval after success', async () => {
    const fetcher = vi.fn().mockResolvedValue('ok');

    renderHook(() => usePolling({ fetcher, interval: 5000 }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(fetcher).toHaveBeenCalledTimes(2);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('enforces minimum 3s interval', async () => {
    const fetcher = vi.fn().mockResolvedValue('ok');

    renderHook(() => usePolling({ fetcher, interval: 500 }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2999);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('backs off exponentially on consecutive errors', async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error('fail'));

    const { result } = renderHook(() =>
      usePolling({ fetcher, interval: 3000, maxConsecutiveErrors: 5 }),
    );

    // 1st call: immediate
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(result.current.consecutiveErrors).toBe(1);

    // 2nd call: after 3s (3000 * 2^0)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(result.current.consecutiveErrors).toBe(2);

    // 3rd call: after 6s (3000 * 2^1)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(result.current.consecutiveErrors).toBe(3);
  });

  it('stops after maxConsecutiveErrors', async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error('fail'));

    const { result } = renderHook(() =>
      usePolling({ fetcher, interval: 3000, maxConsecutiveErrors: 2 }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.consecutiveErrors).toBe(1);
    expect(result.current.stopped).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(result.current.consecutiveErrors).toBe(2);
    expect(result.current.stopped).toBe(true);

    const callsAtStop = fetcher.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
    });
    expect(fetcher).toHaveBeenCalledTimes(callsAtStop);
  });

  it('resets backoff on success after errors', async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue('ok');

    const { result } = renderHook(() =>
      usePolling({ fetcher, interval: 5000, maxConsecutiveErrors: 10 }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.consecutiveErrors).toBe(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(result.current.consecutiveErrors).toBe(0);
    expect(result.current.data).toBe('ok');
  });

  it('uses RateLimitError.retryAfter for backoff', async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new RateLimitError(10))
      .mockResolvedValue('ok');

    const { result } = renderHook(() =>
      usePolling({ fetcher, interval: 3000, maxConsecutiveErrors: 5 }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.consecutiveErrors).toBe(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9999);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(result.current.data).toBe('ok');
  });

  it('does not poll when enabled is false', async () => {
    const fetcher = vi.fn().mockResolvedValue('ok');

    renderHook(() => usePolling({ fetcher, interval: 3000, enabled: false }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('cleans up on unmount', async () => {
    const fetcher = vi.fn().mockResolvedValue('ok');

    const { unmount } = renderHook(() =>
      usePolling({ fetcher, interval: 5000 }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    unmount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('passes AbortSignal to fetcher', async () => {
    let receivedSignal: AbortSignal | undefined;
    const fetcher = vi.fn().mockImplementation((signal: AbortSignal) => {
      receivedSignal = signal;
      return Promise.resolve('ok');
    });

    renderHook(() => usePolling({ fetcher, interval: 5000 }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(receivedSignal).toBeInstanceOf(AbortSignal);
  });

  it('reset restarts polling after stop', async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue('recovered');

    const { result } = renderHook(() =>
      usePolling({ fetcher, interval: 3000, maxConsecutiveErrors: 2 }),
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(result.current.stopped).toBe(true);

    act(() => {
      result.current.reset();
    });
    expect(result.current.stopped).toBe(false);
    expect(result.current.consecutiveErrors).toBe(0);
  });
});
