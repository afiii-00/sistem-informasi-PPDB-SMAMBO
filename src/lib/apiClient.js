import { env } from './env';

const TOKEN_KEY = 'ppdb_api_token';

export function getApiToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setApiToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, { method = 'GET', body = undefined, isFormData = false } = {}) {
  const headers = {};
  const token = getApiToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${env.API_BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    if (response.status === 401) {
      setApiToken('');
    }
    throw new Error(payload?.message || `Permintaan API gagal (${response.status})`);
  }

  return payload;
}

export async function apiFetchBlob(path) {
  const headers = {};
  const token = getApiToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${env.API_BASE_URL}${path}`, { headers });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.message || `Gagal mengunduh file (${response.status})`);
  }

  return response.blob();
}
