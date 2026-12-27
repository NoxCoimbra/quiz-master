import { useEffect, useState } from 'react';
import { useStore } from '../state/store';

// Lê /api/<path> e volta a ler quando perfis ou recordes mudam no servidor.
// Durante a releitura mantém os dados anteriores no ecrã.
export function useApi(path) {
  const version = useStore((s) => s.profilesVersion);
  const [state, setState] = useState({ path: null, data: null, error: null });

  useEffect(() => {
    const abort = new AbortController();
    fetch(`/api/${path}`, { signal: abort.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data) => setState({ path, data, error: null }))
      .catch((error) => {
        if (!abort.signal.aborted) setState((prev) => ({ path, data: prev.path === path ? prev.data : null, error }));
      });
    return () => abort.abort();
  }, [path, version]);

  return state.path === path ? state : { data: null, error: null };
}
