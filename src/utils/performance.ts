
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null;
      func(...args);
    };

    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;
  let lastResult: ReturnType<T>;

  return function executedFunction(...args: Parameters<T>) {
    if (!inThrottle) {
      inThrottle = true;
      lastResult = func(...args);

      setTimeout(() => inThrottle = false, limit);
    }

    return lastResult;
  };
}

export function memoize<T extends (...args: any[]) => any>(
  func: T,
  resolver?: (...args: Parameters<T>) => string
): T {
  const cache = new Map<string, ReturnType<T>>();

  return ((...args: Parameters<T>) => {
    const key = resolver ? resolver(...args) : JSON.stringify(args);

    if (cache.has(key)) return cache.get(key);
    
    const result = func(...args);
    cache.set(key, result);
    return result;
  }) as T;
}

export function requestIdleCallback(
  callback: () => void,
  options?: { timeout?: number }
): number {
  if ('requestIdleCallback' in window) 
    return window.requestIdleCallback(callback, options);
  
  return setTimeout(callback, 1) as unknown as number;
}

export function cancelIdleCallback(handle: number): void {
  if ('cancelIdleCallback' in window) window.cancelIdleCallback(handle);
  
  else clearTimeout(handle);
  
}

export function batchUpdates<T>(
  callback: (batch: T[]) => void,
  maxWait: number = 16
): (item: T) => void {
  let batch: T[] = [];
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  return (item: T) => {
    batch.push(item);

    if (timeoutId) clearTimeout(timeoutId);

    timeoutId = setTimeout(() => {
      if (batch.length > 0) {
        callback([...batch]);
        batch = [];
      }
    }, maxWait);
  };
}
