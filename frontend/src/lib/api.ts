export const base = import.meta.env.VITE_API_URL === "same-origin"
  ? window.location.origin : import.meta.env.VITE_API_URL || "http://localhost:8000";
export const socketURL =
  (import.meta.env.VITE_API_URL !== "same-origin" && import.meta.env.VITE_WS_URL) || base.replace(/^http/, "ws") + "/api/ws";
export async function api<T>(
  path: string,
  profile?: number,
  body?: unknown,
  method?: string,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (profile) headers["X-Profile-Id"] = String(profile);
  if (body !== undefined && !(body instanceof FormData))
    headers["Content-Type"] = "application/json";
  const response = await fetch(base + "/api" + path, {
    headers,
    method: method || (body === undefined ? "GET" : "POST"),
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(
      typeof error.detail === "string"
        ? error.detail
        : "Please check the details and try again.",
    );
  }
  return response.json();
}
