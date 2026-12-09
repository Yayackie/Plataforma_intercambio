"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
export function PhotoGallery({images,title}:{images:string[];title:string}) {
  const [index,setIndex]=useState(0),[zoom,setZoom]=useState(false);
  if(!images.length)return null;
  const current=Math.min(index,images.length-1);
  return <div className="photo-gallery"><button type="button" className={"resource-full-image "+(zoom?"zoomed":"")} onClick={()=>setZoom(!zoom)} aria-label={zoom?"Ajustar fotografía":"Ampliar fotografía"} aria-pressed={zoom}><img src={images[current]} alt={title+" · Foto "+(current+1)}/></button>{images.length>1&&<><div className="gallery-controls"><Button type="button" variant="outline" size="icon" aria-label="Foto anterior" onClick={()=>{setIndex((current+images.length-1)%images.length);setZoom(false);}}><ChevronLeft/></Button><span aria-live="polite">{current+1} / {images.length} fotos</span><Button type="button" variant="outline" size="icon" aria-label="Foto siguiente" onClick={()=>{setIndex((current+1)%images.length);setZoom(false);}}><ChevronRight/></Button></div><div className="photo-thumbnails" aria-label="Todas las fotografías">{images.map((src,i)=><button type="button" key={i} aria-label={"Ver foto "+(i+1)} aria-pressed={i===current} onClick={()=>{setIndex(i);setZoom(false);}}><img src={src} alt={"Miniatura "+(i+1)}/></button>)}</div></>}</div>;
}
