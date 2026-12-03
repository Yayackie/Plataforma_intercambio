import { NextResponse } from "next/server";
import { registerStudent } from "@/lib/registration";
import { getCatalog } from "@/lib/catalog-db";
import { AccessError, checkOrigin } from "@/lib/session";

export async function GET() {
  try {
    const careers = (await getCatalog()).filter(entry => entry.kind === "career" && entry.enabled).map(entry => entry.name);
    return NextResponse.json({ careers }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "No se pudieron cargar las carreras. Intenta de nuevo." }, { status: 503 }); }
}

export async function POST(request: Request) {
  try {
    checkOrigin(request);
    let body: unknown;
    try { body = await request.json(); } catch { throw new AccessError("La solicitud no contiene datos válidos.", 400); }
    await registerStudent(body);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof AccessError ? error.message : "No se pudo crear la cuenta. Intenta de nuevo." }, { status: error instanceof AccessError ? error.status : 500 });
  }
}
