"use client";
import { PhotoGallery } from "./photo-gallery";
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from "@/components/ui/dialog";
export function ResourceDetail({open,onOpenChange,title,description,image,images,details,children}:{open:boolean;onOpenChange:(open:boolean)=>void;title:string;description:string;image?:string;images?:string[];details:[string,string][];children?:React.ReactNode}) {

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="resource-dialog sm:max-w-[760px]"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>Información completa de la publicación</DialogDescription></DialogHeader><PhotoGallery key={title} images={images??(image?[image]:[])} title={title}/><p className="resource-description">{description}</p><dl className="resource-details">{details.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>{children&&<div className="resource-actions">{children}</div>}</DialogContent></Dialog>;
}
