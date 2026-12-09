export function PublicationBadge({label}:{label:string}) {
 const tone=label==='Venta'?'sale':label==='Préstamo'?'loan':label==='Donación'?'gift':['Disponible','Entregada','Devolución completa'].includes(label)?'success':['Vencido','Bloqueada por moderación'].includes(label)?'danger':['Por vencer','En negociación','Pendiente','Entrega informada','Prestado','Asignada'].includes(label)?'warning':'neutral';
 return <span className={"publication-badge badge-"+tone}>{label}</span>;
}
