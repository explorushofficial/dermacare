/**
 * Safely parse an HTTP response body as JSON without throwing opaque
 * `SyntaxError: Unexpected end of JSON input` on empty or non-JSON responses.
 */
export async function readApiJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text.trim()) {
    throw new Error(
      `Server returned an empty response (HTTP ${res.status}). Check your Vercel Runtime Logs for the function error (for example, Node.js runtime version or Firebase Admin initialization).`
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    const contentType = res.headers.get("content-type") ?? "unknown";
    throw new Error(
      `Server returned a non-JSON response (HTTP ${res.status}, ${contentType}). Please check server deployment logs.`
    );
  }
}
