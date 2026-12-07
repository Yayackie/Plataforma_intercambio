const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const handlers=new Map();let tick,stopped=false,invalid=0,updated=0,next=async()=>({status:200,ok:true,json:async()=>({user:{id:1}})});
const exportsObject={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/watch-session.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{
 exports:exportsObject,AbortController,fetch:(...args)=>next(...args),window:{setInterval(fn,ms){assert.equal(ms,2000);tick=fn;return 1;},clearInterval(){stopped=true;},addEventListener(n,fn){handlers.set(n,fn);},removeEventListener(n){handlers.delete(n);}}
});
(async()=>{
 const stop=exportsObject.watchSession(()=>updated++,()=>invalid++);
 await tick();assert.equal(updated,1);
 next=async()=>({status:503,ok:false});await tick();assert.equal(invalid,0);
 next=async()=>{throw Error('offline');};await handlers.get('online')();assert.equal(invalid,0);
 next=async()=>({status:401,ok:false});await tick();assert.equal(invalid,1);
 await handlers.get('focus')();assert.equal(invalid,2);
 let resolve;next=()=>new Promise(r=>{resolve=r;});const pending=tick();await tick();stop();resolve({status:401,ok:false});await pending;
 assert.equal(invalid,2);assert.equal(handlers.size,0);assert.ok(stopped);
 console.log('PASS: automatic session expiry without reload, focus/online checks, no logout on network/server failures, no stale callbacks after cleanup.');
})().catch(e=>{console.error(e);process.exitCode=1;});
