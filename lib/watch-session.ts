import type { UserAccount } from './marketplace-types';

// Keep an open client in sync with server-side account revocation.
export function watchSession(onUser:(user:UserAccount)=>void,onInvalid:()=>void){
  const controller=new AbortController();let checking=false;
  async function check(){
    if(checking)return;checking=true;
    try{
      const response=await fetch('/api/session',{cache:'no-store',signal:controller.signal});
      if(controller.signal.aborted)return;
      if(response.status===401)onInvalid();
      else if(response.ok){const {user}=await response.json() as {user:UserAccount};if(!controller.signal.aborted)onUser(user);}
    }catch{ /* Offline and server failures are not evidence of revoked access. */ }
    finally{checking=false;}
  }
  const timer=window.setInterval(check,2000);
  window.addEventListener('focus',check);window.addEventListener('online',check);
  return()=>{controller.abort();window.clearInterval(timer);window.removeEventListener('focus',check);window.removeEventListener('online',check);};
}
