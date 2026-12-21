"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {Eye,Copy,Heart,ArrowUpRight,Clock3} from "lucide-react";
import type {ScriptRecord} from "@/types";
import {useVault} from "@/components/providers";
export function ScriptCard({script,compact=false}:{script:ScriptRecord;compact?:boolean}){
 const {favorites,toggleFavorite,authUser,configured}=useVault();const router=useRouter();
 async function favorite(){if(configured&&!authUser){router.push("/auth");return;}try{await toggleFavorite(script.id)}catch(e){console.error("Could not save favorite:",e)}}
 return <article className={"script-card "+(compact?"compact":"")}><Link href={"/script/"+script.id}><div className="script-cover" style={{backgroundImage:"linear-gradient(180deg,transparent,#0a0d12a8),url("+script.thumbnail+")"}}><span className="category-pill">{script.category}</span><span className="cover-open"><ArrowUpRight size={16}/></span></div></Link><div className="script-card-body"><div className="card-title-row"><Link href={"/script/"+script.id} className="script-title">{script.title}</Link><button className={"heart-button "+(favorites.includes(script.id)?"hearted":"")} onClick={favorite} aria-label="Toggle favorite"><Heart size={16} fill={favorites.includes(script.id)?"currentColor":"none"}/></button></div><p className="script-desc">{script.description}</p><div className="tag-row">{script.tags.slice(0,3).map(t=><span className="tag" key={t}>{t}</span>)}</div><div className="card-meta"><span className="author-dot">{script.author[0]?.toUpperCase()||"C"}</span><b>{script.author}</b><span>·</span><span>{script.game}</span></div><div className="card-stats"><span><Eye size={14}/>{script.views.toLocaleString()}</span><span><Copy size={14}/>{script.copies.toLocaleString()}</span><span className="updated"><Clock3 size={13}/>{script.updatedAt}</span></div></div></article>
}