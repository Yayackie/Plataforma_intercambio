import { NextResponse } from "next/server";
import { requireSession, AccessError, checkOrigin } from "@/lib/session";
import { getActivity, deleteActivity } from "@/lib/activity-db";
export async function DELETE(request: Request) {
  try {
    checkOrigin(request);
    const actor = await requireSession(request);
    const body = await request.json() as {id?:unknown}|null;
    const id=body?.id;
    await deleteActivity(actor.id,id);
    return NextResponse.json({ok:true});
  } catch(e) { return NextResponse.json({error:e instanceof AccessError?e.message:'No se pudo eliminar el registro.'},{status:e instanceof AccessError?e.status:500}); }
}
export async function GET(request: Request) {
  try { const actor = await requireSession(request); return NextResponse.json({ events: await getActivity(actor.id) }, { headers: { "Cache-Control": "no-store" } }); }
  catch (e) { return NextResponse.json({error: e instanceof AccessError ? e.message : "No se pudo consultar el historial."}, {status: e instanceof AccessError ? e.status : 500}); }
}
