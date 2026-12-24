const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const BASE_URL = (configuredBaseUrl || '/api/v1').replace(/\/+$/, '');

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error?: { code: string; message: string };
}

export class ApiClient {
  private token: string | null = localStorage.getItem('pitchxi_admin_token');

  setToken(token: string | null) {
    this.token = token;
    if (token) localStorage.setItem('pitchxi_admin_token', token);
    else localStorage.removeItem('pitchxi_admin_token');
  }

  hasToken() {
    return Boolean(this.token);
  }

  async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;

    const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
    const body = (await res.json()) as ApiEnvelope<T>;
    if (!res.ok || !body.success) {
      throw new Error(body.error?.message ?? `Request failed (${res.status})`);
    }
    return body.data;
  }
}

export const api = new ApiClient();
