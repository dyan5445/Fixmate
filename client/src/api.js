import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      window.location.assign('/login');
    }
    err.message = err.response?.data?.error || 'Cannot reach the server. Check your connection.';
    return Promise.reject(err);
  },
);

// GET a URL and keep the result. Pass refreshMs to poll.
export function useGet(url, refreshMs) {
  const [state, setState] = useState({ url: null, data: null, error: '' });

  const load = useCallback(
    (signal) =>
      api.get(url, { signal }).then(
        (res) => setState({ url, data: res.data, error: '' }),
        (err) => {
          if (!signal?.aborted) setState((s) => ({ url, data: s.url === url ? s.data : null, error: err.message }));
        },
      ),
    [url],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    const timer = refreshMs && setInterval(() => load(controller.signal), refreshMs);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [load, refreshMs]);

  const current = state.url === url;
  return {
    data: current ? state.data : null,
    error: current ? state.error : '',
    reload: () => load(),
    setData: (data) => setState({ url, data, error: '' }),
  };
}

export default api;
