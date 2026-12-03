import "server-only";
import { db, passwordHash } from "./users-db";
import { getCatalog } from "./catalog-db";
import { AccessError } from "./session";

export async function registerStudent(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new AccessError("Revisa los datos de tu cuenta.", 400);
  const { name, email, password, career, semester } = input as Record<string, unknown>;
  const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (normalized.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@itesa\.edu\.mx$/.test(normalized) || normalized.startsWith('.') || normalized.includes('..') || normalized.includes('.@'))
    throw new AccessError("Usa un correo válido con terminación @itesa.edu.mx.", 400);
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) throw new AccessError("Escribe tu nombre, de 2 a 100 caracteres.", 400);
  if (typeof password !== "string" || password.length < 8 || password.length > 128 || !password.trim()) throw new AccessError("Usa una contraseña de 8 a 128 caracteres.", 400);
  if (typeof semester !== "number" || !Number.isInteger(semester) || semester < 1 || semester > 9) throw new AccessError("Selecciona un semestre entre 1 y 9.", 400);
  const entries = await getCatalog();
  if (typeof career !== "string" || !entries.some(entry => entry.kind === "career" && entry.enabled && entry.name === career)) throw new AccessError("Selecciona una carrera disponible.", 400);
  // Never accept a role or account status from a public registration request.
  const result = await db().prepare("INSERT INTO users (name,email,password_hash,career,semester,role,status,created_at) VALUES (?,?,?,?,?,'Estudiante','Activo',?) ON CONFLICT(email) DO NOTHING")
    .bind(name.trim(), normalized, await passwordHash(normalized, password), career, semester, new Date().toISOString()).run();
  if (!result.meta.changes) throw new AccessError("Este correo ya tiene una cuenta. Inicia sesión o solicita apoyo al administrador.", 409);
}
