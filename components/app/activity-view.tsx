"use client";
import { useEffect,useRef,useState } from "react";
import { DeleteConfirmation } from "./delete-confirmation";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { ActivityEvent } from "@/lib/activity-types";
import { readLocalActivity, deleteLocalActivity } from "@/lib/local-activity";
export function ActivityView({userId}:{userId:number}){
  const [events,setEvents]=useState<ActivityEvent[]>([]),[local,setLocal]=useState<ActivityEvent[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[category,setCategory]=useState('Todos'),[query,setQuery]=useState('');
  const removed=useRef(new Set<string>());
  const [deleting,setDeleting]=useState<string>();
  const [deleteTarget,setDeleteTarget]=useState<ActivityEvent>();
  async function remove(event:ActivityEvent){
    if(deleting)return;
    setDeleting(event.id);setError('');
    try{if(event.source==='local'){deleteLocalActivity(userId,event.id);}else{const r=await fetch('/api/activity',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:event.id})});if(!r.ok){const data=await r.json() as {error?:string};throw Error(data.error);}}removed.current.add(event.id);setEvents(items=>items.filter(e=>e.id!==event.id));setLocal(items=>items.filter(e=>e.id!==event.id));}
    finally{setDeleting(undefined);}
  }
  useEffect(()=>{let active=true;const read=()=>setLocal(readLocalActivity(userId));read();window.addEventListener('campus-activity',read);async function refresh(){try{const r=await fetch('/api/activity',{cache:'no-store'});const data=await r.json() as {events:ActivityEvent[];error?:string};if(!r.ok)throw Error(data.error);if(active){setEvents(data.events.filter(e=>!removed.current.has(e.id)));setError('');}}catch(e){if(active)setError(e instanceof Error?e.message:'No se pudo cargar el historial.');}finally{if(active)setLoading(false);}}void refresh();const timer=setInterval(refresh,5000);return()=>{active=false;clearInterval(timer);window.removeEventListener('campus-activity',read);};},[userId]);
  const visible=[...events,...local].filter(e=>(category==='Todos'||e.category===category)&&`${e.title} ${e.detail}`.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt));
  return <section className="view-section activity-view"><div className="section-heading"><div><h1>Mi historial</h1><p>Publicaciones, solicitudes, donaciones y devoluciones registradas desde la incorporación del historial.</p></div></div><p>Las nuevas publicaciones y sus cambios se comparten entre dispositivos. Cerrar una publicación no confirma una venta ni identifica al comprador. Los movimientos anteriores sin fecha no se reconstruyen.</p><div className="filter-bar"><Input aria-label="Buscar en el historial" placeholder="Buscar artículo o movimiento" value={query} onChange={e=>setQuery(e.target.value)}/><label>Tipo de movimiento <select value={category} onChange={e=>setCategory(e.target.value)}>{['Todos','Venta','Préstamo','Donación','Publicación'].map(c=><option key={c}>{c}</option>)}</select></label></div>{error&&<p role="alert">{error}</p>}{loading&&<p role="status">Cargando historial…</p>}{!loading&&!visible.length&&<div className="empty-state"><p>No hay movimientos que coincidan.</p></div>}<div className="activity-list">{visible.map(e=><article key={e.id}><div><p className="eyebrow">{e.category} · {e.source==='local'?'Este navegador':'Compartido entre tus dispositivos'}</p><h3>{e.title}</h3><p>{e.detail}</p><time dateTime={e.occurredAt}>{new Date(e.occurredAt).toLocaleString('es-MX')}</time></div><Button variant="ghost" size="sm" disabled={!!deleting} aria-label={`Eliminar registro: ${e.title}`} onClick={()=>setDeleteTarget(e)}><Trash2 aria-hidden="true"/>{deleting===e.id?"Eliminando…":"Eliminar"}</Button></article>)}</div>{deleteTarget&&<DeleteConfirmation title="¿Eliminar este registro?" itemName={deleteTarget.title} description="Se quitará únicamente de tu historial. El artículo y los acuerdos conservarán su estado." onCancel={()=>setDeleteTarget(undefined)} onConfirm={()=>remove(deleteTarget)}/>}</section>;
}
