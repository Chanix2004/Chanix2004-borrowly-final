import AsyncStorage from '@react-native-async-storage/async-storage';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:3000';
const TOKEN_KEY = 'borrowly_token';

type ApiError = Error & { fields?: Record<string, string>; code?: string; status?: number };

export async function getStoredToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function storeToken(token: string | null) {
  if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T>(path: string, options: RequestInit = {}) {
  const token = await getStoredToken();
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error?.message || 'The request could not be completed.') as ApiError;
    error.fields = data.error?.fields;
    error.code = data.error?.code;
    error.status = response.status;
    throw error;
  }
  return data as T;
}

export async function signIn(email: string, password: string) {
  const data = await apiFetch<{ token: string; csrf: string; user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  await storeToken(data.token);
  return data;
}

export async function signOut() {
  try { await apiFetch('/api/auth/logout', { method: 'POST' }); } finally { await storeToken(null); }
}

export type User = { id: string; name: string; email: string; role: 'admin' | 'user' };
export type Item = { id: string; name: string; category: string; description: string; condition: string; location: string; available: boolean; imageUrl?: string };
export type Loan = { id: string; status: string; requestedAt: string; dueDate?: string | null; notes?: string; item?: Pick<Item, 'id' | 'name' | 'category' | 'location'> };
