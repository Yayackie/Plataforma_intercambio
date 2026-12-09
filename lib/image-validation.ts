import { AccessError } from "./session";
export function validateImage(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 400000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))
    throw new AccessError("La imagen debe ser JPG, PNG o WebP y ocupar menos de 300 KB.",400);
  return value;
}

export function encodeImages(input: Record<string, unknown>): string | null {
  const values = input.images ?? (input.image ? [input.image] : []);
  if (!Array.isArray(values) || values.length > 6) throw new AccessError('Puedes subir hasta 6 fotos.', 400);
  const photos = values.map(value => {
    const photo = validateImage(value);
    if (!photo) throw new AccessError('Fotografía inválida.', 400);
    return photo;
  });
  if (photos.join('').length > 1500000) throw new AccessError('Las fotos superan el tamaño total permitido. Reduce su tamaño.', 400);
  return photos.length ? JSON.stringify(photos) : null;
}

// Existing single-photo publications remain readable without a migration.
export function decodeImages(value: unknown): string[] {
  if (typeof value !== 'string' || !value) return [];
  if (!value.startsWith('[')) return [value];
  try { const photos: unknown = JSON.parse(value); return Array.isArray(photos) ? photos.filter((p): p is string => typeof p === 'string') : []; }
  catch { return []; }
}

