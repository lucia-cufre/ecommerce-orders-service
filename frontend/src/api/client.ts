// Shared HTTP client: base URL, JSON headers and error handling for every request

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// Calls the API and returns the JSON body. Any status not in okStatuses becomes an
// ApiError with the backend's message, so pages can show it as it is.
export async function request<T>(
  path: string,
  options: RequestInit = {},
  okStatuses = [200, 201],
) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const body = await response.json().catch(() => null);

  if (!okStatuses.includes(response.status)) {
    throw new ApiError(
      body?.error ?? `Request failed (${response.status})`,
      response.status,
    );
  }
  return body as T;
}

export const withEmail = (email: string) =>
  `email=${encodeURIComponent(email)}`;
