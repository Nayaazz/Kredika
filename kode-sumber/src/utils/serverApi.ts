// Klien API untuk backend PHP/MySQL (folder /api di hosting).
// Aktif hanya jika VITE_API_URL diisi (otomatis di build produksi: /api/index.php).
const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? '';
const TOKEN_KEY = 'kredika_api_token_v1';

export const isServerMode = (): boolean => API_URL.length > 0;

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // abaikan
  }
}

export class ApiError extends Error {
  status: number;
  code?: string;
  serverVersion?: number;
  constructor(message: string, status: number, code?: string, serverVersion?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.serverVersion = serverVersion;
  }
}

async function call<T>(action: string, method: string, body?: unknown, auth = true, keepalive = false): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (auth && token) headers['X-Auth-Token'] = token;
  let res: Response;
  try {
    res = await fetch(`${API_URL}?action=${action}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      keepalive,
    });
  } catch {
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.', 0);
  }
  const raw = await res.text().catch(() => '');
  let data: any = null;
  try {
    data = JSON.parse(raw);
  } catch {
    // respons bukan JSON (mis. halaman pemeriksaan anti-bot hosting atau error PHP)
  }
  if (data === null || typeof data !== 'object') {
    console.error('[Kredika] Respons API bukan JSON:', res.status, raw.slice(0, 300));
    throw new ApiError(
      'Server memberi respons yang tidak terbaca. Muat ulang halaman lalu coba lagi. Jika terus berulang, hubungi admin.',
      res.status
    );
  }
  if (!res.ok) {
    throw new ApiError(
      data?.error ?? `Server error (${res.status})`,
      res.status,
      typeof data?.code === 'string' ? data.code : undefined,
      typeof data?.serverVersion === 'number' ? data.serverVersion : undefined
    );
  }
  return data as T;
}

export interface ServerProfile {
  fullName: string;
  nik: string;
  businessName: string;
  businessType: string;
  email: string;
  phone: string;
  city: string;
  businessAddress: string;
}

export interface RegisterResponse {
  ok?: boolean;
  needsVerification?: boolean;
  email?: string;
  message?: string;
  token?: string;
}

export const apiRegister = (payload: Record<string, unknown>) =>
  call<RegisterResponse>('register', 'POST', payload, false);

export const apiRegisterVerify = (email: string, code: string) =>
  call<{ ok: boolean; verified: boolean; message: string }>('register-verify', 'POST', { email, code }, false);

export const apiRegisterResend = (email: string) =>
  call<{ ok: boolean; message: string }>('register-resend', 'POST', { email }, false);

export const apiLogin = (identifier: string, password: string) =>
  call<{ token: string; profile: ServerProfile }>('login', 'POST', { identifier, password }, false);

export const apiLogout = () => call<{ ok: boolean }>('logout', 'POST').catch(() => undefined);

export const apiPull = () => call<{ state: any; version?: number }>('state', 'GET');

export const apiPush = (
  state: unknown,
  keepalive = false,
  options?: { baseVersion?: number | null; forceOverwrite?: boolean }
) =>
  call<{ ok: boolean; version?: number; savedAt?: string }>(
    'state',
    'PUT',
    {
      state,
      ...(options?.baseVersion !== undefined ? { baseVersion: options.baseVersion } : {}),
      ...(options?.forceOverwrite ? { forceOverwrite: true } : {}),
    },
    true,
    keepalive
  );

export const apiResetRequest = (email: string) =>
  call<{ ok: boolean; message: string }>('reset-request', 'POST', { email }, false);

export const apiResetConfirm = (email: string, code: string, newPassword: string) =>
  call<{ ok: boolean }>('reset-confirm', 'POST', { email, code, newPassword }, false);

export const apiChangePassword = (currentPassword: string, newPassword: string) =>
  call<{ ok: boolean }>('change-password', 'POST', { currentPassword, newPassword });

export const apiDeleteAccount = (password: string) =>
  call<{ ok: boolean }>('delete-account', 'POST', { password });
