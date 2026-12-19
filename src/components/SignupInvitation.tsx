import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/hooks/useLanguage";
import { getConsent, onConsentChange } from "@/lib/consent";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const copy = {
 en: {title:"Make new friends on ISEXY",description:"Join our adult (18+) community for conversations and friendship.",join:"Create an account",later:"Not now"},
 fr: {title:"Faites de nouvelles connaissances sur ISEXY",description:"Rejoignez notre communauté adulte (18+) pour échanger et nouer des amitiés.",join:"Créer un compte",later:"Pas maintenant"},
 es: {title:"Haz nuevas amistades en ISEXY",description:"Únete a nuestra comunidad adulta (18+) para conversar y hacer amistades.",join:"Crear una cuenta",later:"Ahora no"},
};
// No discount is advertised until an official offer and redemption mechanism are approved.
export function SignupInvitation({eligible}: {eligible:boolean}) {
 const {language}=useLanguage();
 const t=copy[language.code==="fr" || language.code==="es" ? language.code : "en"];
 const [open,setOpen]=useState(false);
 const [consentReady,setConsentReady]=useState(()=>getConsent().decidedAt!==null);
 useEffect(()=>onConsentChange(state=>setConsentReady(state.decidedAt!==null)),[]);
 useEffect(()=>{
   if(!eligible || !consentReady){setOpen(false);return;}
   try {if(localStorage.getItem("isexy_signup_invitation_seen")) return;} catch {return;}
   const timer=window.setTimeout(()=>setOpen(true),5000);
   return ()=>window.clearTimeout(timer);
 },[eligible,consentReady]);
 const dismiss=()=>{setOpen(false);try{localStorage.setItem("isexy_signup_invitation_seen","1");}catch{/* storage unavailable */}};
 return <Dialog open={eligible && open} onOpenChange={value=>{if(!value)dismiss();}}>
  <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md">
   <DialogHeader><DialogTitle>{t.title}</DialogTitle><DialogDescription>{t.description}</DialogDescription></DialogHeader>
   <Button asChild><Link to="/auth?mode=signup" onClick={dismiss}>{t.join}</Link></Button>
   <Button variant="ghost" onClick={dismiss}>{t.later}</Button>
  </DialogContent>
 </Dialog>;
}
