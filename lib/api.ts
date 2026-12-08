import { toast } from "./toast";

const DEFAULT_API_URL =
  process.env.NODE_ENV === "production"
    ? "https://sutradhaarnews-api.onrender.com/api/v1"
    : "http://localhost:4000/api/v1";

function normalizeApiUrl(value?: string) {
  const url = (value || DEFAULT_API_URL).trim().replace(/\/+$/, "");
  return url.endsWith("/api/v1") ? url : `${url}/api/v1`;
}

// This project-specific name prevents an unrelated NEXT_PUBLIC_API_URL left in
// Vercel from being embedded into the browser bundle.
export const API_URL = normalizeApiUrl(
  process.env.NEXT_PUBLIC_SUTRADHAAR_API_URL,
);
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit & { silent?: boolean } = {},
): Promise<T> {
  const { silent, ...request } = options;
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("sutradhaar_admin_token")
      : null;
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...request,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new ApiError(
        response.status,
        Array.isArray(body.message)
          ? body.message.join(" · ")
          : body.message || `अनुरोध पूरा भएन (${response.status})`,
      );
    }
    return response.status === 204 ? (undefined as T) : await response.json();
  } catch (error) {
    if (!silent && !options.signal?.aborted)
      toast.error(error instanceof Error ? error.message : "API सेवा उपलब्ध छैन।");
    throw error;
  }
}
