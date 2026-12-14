import type {
  AdminDashboardResponse,
  AdminStatisticsResponse,
  CreateOrderPayload,
  Order,
  OrderDetail,
  OrderStatus,
  OrderStatusHistory,
  RegisterPayload,
  RestaurantMenuResponse,
  RestaurantSummary,
  TokenResponse,
  User,
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_STORAGE_KEY = 'pulsebite_access_token';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    code = 'API_ERROR',
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    let code = 'HTTP_ERROR';
    let details: Record<string, unknown> | undefined;

    try {
      const payload = await response.json();
      if (payload?.error) {
        message = payload.error.message || message;
        code = payload.error.code || code;
        details = payload.error.details;
      } else if (typeof payload?.detail === 'string') {
        message = payload.detail;
      } else if (Array.isArray(payload?.detail)) {
        message = payload.detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(', ') || message;
      }
    } catch {
      // Non-JSON error response
    }

    throw new ApiError(message, response.status, code, details);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const authApi = {
  login(email: string, password: string): Promise<TokenResponse> {
    return request<TokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  register(payload: RegisterPayload): Promise<TokenResponse> {
    return request<TokenResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  me(): Promise<User> {
    return request<User>('/auth/me');
  },
};

export const restaurantsApi = {
  list(params?: { cuisine?: string; search?: string }): Promise<RestaurantSummary[]> {
    const query = new URLSearchParams();
    if (params?.cuisine && params.cuisine !== 'All') {
      query.set('cuisine', params.cuisine);
    }
    if (params?.search?.trim()) {
      query.set('search', params.search.trim());
    }
    const qs = query.toString();
    return request<RestaurantSummary[]>(`/restaurants${qs ? `?${qs}` : ''}`);
  },
  get(id: number): Promise<RestaurantSummary> {
    return request<RestaurantSummary>(`/restaurants/${id}`);
  },
  getMenu(id: number): Promise<RestaurantMenuResponse> {
    return request<RestaurantMenuResponse>(`/restaurants/${id}/menu`);
  },
};

export const ordersApi = {
  create(payload: CreateOrderPayload): Promise<OrderDetail> {
    return request<OrderDetail>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  list(status?: OrderStatus | 'ALL'): Promise<Order[]> {
    const qs = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    return request<Order[]>(`/orders${qs}`);
  },
  get(id: number): Promise<OrderDetail> {
    return request<OrderDetail>(`/orders/${id}`);
  },
  getHistory(id: number): Promise<OrderStatusHistory[]> {
    return request<OrderStatusHistory[]>(`/orders/${id}/history`);
  },
  updateStatus(
    id: number,
    payload: { status: OrderStatus; note?: string; expected_version?: number }
  ): Promise<OrderDetail> {
    return request<OrderDetail>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  cancel(
    id: number,
    payload: { reason?: string; expected_version?: number }
  ): Promise<OrderDetail> {
    return request<OrderDetail>(`/orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const adminApi = {
  dashboard(): Promise<AdminDashboardResponse> {
    return request<AdminDashboardResponse>('/admin/dashboard');
  },
  orders(params?: { status?: OrderStatus | 'ALL'; restaurant_id?: number }): Promise<Order[]> {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') {
      query.set('status', params.status);
    }
    if (params?.restaurant_id) {
      query.set('restaurant_id', String(params.restaurant_id));
    }
    const qs = query.toString();
    return request<Order[]>(`/admin/orders${qs ? `?${qs}` : ''}`);
  },
  statistics(): Promise<AdminStatisticsResponse> {
    return request<AdminStatisticsResponse>('/admin/statistics');
  },
};

