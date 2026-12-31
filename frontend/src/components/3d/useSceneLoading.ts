import { useCallback, useState } from 'react';

export function useSceneLoading() {
  const [pendingCount, setPendingCount] = useState(0);

  const onPendingChange = useCallback((delta: 1 | -1) => {
    setPendingCount((current) => Math.max(0, current + delta));
  }, []);

  return {
    loading: pendingCount > 0,
    onPendingChange,
  };
}
