const isNative = typeof window !== 'undefined' && (
  window.location.origin.startsWith('capacitor:') || 
  (window.location.hostname === 'localhost' && window.location.port !== '3000') ||
  window.location.origin.startsWith('file:') ||
  window.location.protocol === 'file:'
);

const BACKEND_URL = isNative 
  ? 'https://ais-pre-rvtec7hf7h65wwk677i3uy-11840628841.asia-southeast1.run.app'
  : '';

export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  let target: RequestInfo | URL = input;
  if (typeof input === 'string') {
    if (input.startsWith('/')) {
      target = `${BACKEND_URL}${input}`;
    }
  } else if (input instanceof URL) {
    if (input.pathname.startsWith('/')) {
      target = new URL(input.pathname + input.search, BACKEND_URL || window.location.origin);
    }
  }

  const urlStr = typeof target === 'string' ? target : (target instanceof URL ? target.href : target.url);
  if (urlStr.includes('/api/') && !urlStr.includes('/api/user/')) {
    const activeOwner = localStorage.getItem('selected_cabinet_owner') || '';
    if (activeOwner) {
      init = init || {};
      const headers = new Headers(init.headers);
      headers.set('x-cabinet-owner', activeOwner);
      init.headers = headers;
    }
  }
  return fetch(target, init);
}

