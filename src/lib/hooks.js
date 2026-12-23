import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui/use-toast';

/** Loads data when `deps` change. `reload` refreshes without blanking the page. */
export function useLoad(fn, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    const run = ++latest.current; // a slow, older response must not overwrite a newer one
    try {
      const data = await fn();
      if (run === latest.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (run === latest.current) setState((s) => ({ ...s, error, loading: false }));
    }
  }, deps);
  useEffect(() => {
    setState((s) => ({ ...s, loading: true }));
    reload();
  }, [reload]);
  return { ...state, reload };
}

/** Runs one action at a time and shows its outcome. `busy` is the key of the running one. */
export function useAction() {
  const { toast } = useToast();
  const [busy, setBusy] = useState(null);
  const run = async (key, fn, success) => {
    setBusy(key);
    try {
      const result = await fn();
      if (success) toast({ title: success });
      return result ?? true;
    } catch (e) {
      toast({ title: e.message, variant: 'destructive' });
      return false;
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}
