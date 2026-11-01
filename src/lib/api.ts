// API Client for Closeté Ops Admin Dashboard
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("admin_access_token") || localStorage.getItem("token");
}

const ACCESS_TOKEN_KEY = "admin_access_token";
const REFRESH_TOKEN_KEY = "admin_refresh_token";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setAuthToken(token: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACCESS_TOKEN_KEY, token);
  localStorage.setItem("token", token);
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `admin_token=${token}; path=/; max-age=${SESSION_MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
}

export function setAuthSession(accessToken: string, refreshToken?: string) {
  setAuthToken(accessToken);
  if (typeof window !== "undefined" && refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
}

export function clearAuthToken() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("admin_access_token");
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem("token");
  document.cookie = "admin_token=; path=/; max-age=0";
}

let refreshPromise: Promise<string | null> | null = null;

async function renewAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh-token`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify({ refreshToken }),
      });
      const json = await res.json().catch(() => ({}));
      const accessToken = json?.data?.accessToken;
      if (!res.ok || !accessToken) return null;

      setAuthToken(accessToken);
      return accessToken as string;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function expireSession() {
  clearAuthToken();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("closete:auth-expired"));
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  hasRetried = false,
): Promise<{ success: boolean; data?: T; message?: string; error?: any; pagination?: { total: number; page?: number; limit?: number; totalPage?: number } }> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  try {
    const url = endpoint.startsWith("http")
      ? endpoint
      : `${API_BASE_URL}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

    const res = await fetch(url, {
      ...options,
      headers,
    });

    if (res.status === 401 && token && !hasRetried) {
      const renewedToken = await renewAccessToken();
      if (renewedToken) {
        return request<T>(endpoint, options, true);
      }
      expireSession();
    }

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        message: json.message || "Request failed",
        error: json,
      };
    }

    return {
      success: true,
      data: json.data !== undefined ? json.data : json,
      message: json.message,
      pagination: json.pagination,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Network error. Make sure the backend server is running.",
      error,
    };
  }
}

export const adminApi = {
  // Auth
  login: async (email: string, password: string) => {
    return request<{ accessToken: string; refreshToken: string; user?: any }>("/auth/admin/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  // Products / Moderation
  getPendingProducts: async () => {
    return request<any[]>("/products/admin/pending-review");
  },
  getPendingProductCount: async () => {
    return request<unknown[]>("/products/admin/pending-review?limit=1&fields=_id");
  },

  getProductDetails: async (id: string) => {
    return request<any>(`/products/${id}`);
  },

  updateProduct: async (id: string, data: any) => {
    return request<any>(`/products/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  approveProduct: async (id: string, data: any) => {
    return request<any>(`/products/admin/${id}/approve`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  rejectProduct: async (id: string, reason: string) => {
    return request<any>(`/products/admin/${id}/reject`, {
      method: "PATCH",
      body: JSON.stringify({ reason }),
    });
  },

  // Orders
  getAllOrders: async () => {
    const first = await request<any[]>("/orders/admin/all?page=1&limit=100");
    if (!first.success || !Array.isArray(first.data)) return first;
    const items = [...first.data];
    const pages = first.pagination?.totalPage ?? Math.ceil((first.pagination?.total ?? items.length) / 100);
    for (let page = 2; page <= pages; page++) {
      const next = await request<any[]>(`/orders/admin/all?page=${page}&limit=100`);
      if (!next.success || !Array.isArray(next.data)) return { ...next, success: false };
      items.push(...next.data);
    }
    return { ...first, data: items };
  },

  updateOrderStatus: async (
    orderId: string,
    status: string,
    note?: string,
    requestedOutcome?: string
  ) => {
    return request<any>(`/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, note, requestedOutcome }),
    });
  },

  updateSchedule: async (orderId: string, schedule: any) => {
    return request<any>(`/orders/${orderId}/schedule`, {
      method: "PATCH",
      body: JSON.stringify(schedule),
    });
  },

  releasePayout: async (orderId: string) => {
    return request<any>(`/orders/${orderId}/payout`, {
      method: "PATCH",
    });
  },

  confirmDelivery: async (orderId: string) => {
    return request<any>(`/orders/${orderId}/confirm-delivery`, {
      method: "PATCH",
    });
  },

  // Issues
  getIssues: async () => {
    return request<any[]>("/issues");
  },

  getIssueById: async (id: string) => {
    return request<any>(`/issues/${id}`);
  },

  reportIssue: async (data: {
    productId?: string;
    orderId?: string;
    issueType: string;
    outcome: string;
    reason?: string;
  }) => {
    return request<any>("/issues", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },


  resolveIssue: async (id: string, action: "retry_collection" | "retry_delivery" | "cancel_order" | "dispatch") => {
    return request<any>(`/issues/${id}/resolve`, {
      method: "PATCH",
      body: JSON.stringify({ action }),
    });
  },

  // Admin Profile & Auth
  getCustomers: async (query: URLSearchParams) => request<any[]>(`/user/admin/customers?${query}`),
  suspendCustomer: async (id: string, reason: string) => request<any>(`/user/admin/customers/${id}/status`, {
    method: 'PATCH', body: JSON.stringify({ status: 'suspended', reason }),
  }),
  unsuspendCustomer: async (id: string) => request<any>(`/user/admin/customers/${id}/status`, {
    method: 'PATCH', body: JSON.stringify({ status: 'active' }),
  }),
  getProfile: async () => {
    return request<any>("/user/profile");
  },

  changePassword: async (currentPassword: string, newPassword: string, confirmPassword: string) => {
    return request<any>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
    });
  },

  // Notifications
  getNotifications: async () => {
    return request<any>("/notifications");
  },

  getNotificationUnreadCount: async () => {
    return request<{ unreadCount: number }>("/notifications/unread-count");
  },

  markAllNotificationsRead: async () => {
    return request<any>("/notifications/read-all", {
      method: "PATCH",
    });
  },

  markNotificationRead: async (id: string) => {
    return request<any>(`/notifications/${id}/read`, {
      method: "PATCH",
    });
  },

  registerDeviceToken: async (registrationToken: string) => {
    return request<any>("/notifications/devices", {
      method: "POST",
      body: JSON.stringify({
        registrationToken,
        platform: "web",
      }),
    });
  },
};


