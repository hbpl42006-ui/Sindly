import axios from "axios";

/**
 * Extracts a user-friendly error message from DRF error responses.
 */
export function extractApiError(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error ? error.message : fallback;
  }

  const data = error.response?.data;
  if (!data) {
    if (error.code === "ECONNABORTED") {
      return "Request timed out. Please check your connection.";
    }
    return "Could not reach the server. Check your network connection.";
  }

  if (typeof data === "string") return data;

  if (typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.message === "string") return record.message;
    if (Array.isArray(record.message) && typeof record.message[0] === "string") {
      return record.message[0];
    }
    if (typeof record.detail === "string") return record.detail;

    for (const key of Object.keys(record)) {
      if (key === "code") continue;
      const val = record[key];
      if (Array.isArray(val) && typeof val[0] === "string") {
        return val[0];
      }
      if (typeof val === "string") {
        return val;
      }
    }
  }

  return fallback;
}
