export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T = any>(
  url: string,
  options: RequestInit = {},
  onUnauthorized?: () => void
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };
  const res = await fetch(url, { credentials: "same-origin", ...options, headers });
  let data: any = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (res.status === 401 && onUnauthorized) {
    onUnauthorized();
  }
  if (!res.ok) {
    throw new ApiError(data.error || `요청 오류 (${res.status})`, res.status);
  }
  return data as T;
}
