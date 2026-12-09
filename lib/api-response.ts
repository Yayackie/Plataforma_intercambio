/** Keep infrastructure error pages and JSON parser details out of the interface. */
export async function readApiResponse<T>(response: Response): Promise<T> {
  const fallback = "No se pudo conectar con la plataforma. Intenta de nuevo en unos momentos.";
  if (!response.headers.get("content-type")?.includes("application/json")) throw new Error(fallback);
  let data: T & { error?: unknown };
  try { data = await response.json(); } catch { throw new Error(fallback); }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(fallback);
  if (!response.ok) {
    const message = typeof data.error === "string" && !/[<>]/.test(data.error) ? data.error : fallback;
    throw new Error(message);
  }
  return data;
}
