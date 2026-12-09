const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function compile(file) {
  return ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
}
const api = {};
vm.runInNewContext(compile('lib/api-response.ts'), {exports:api,Error});
(async()=>{
  await assert.rejects(api.readApiResponse(new Response('<!DOCTYPE html><html>Error</html>',{status:502,headers:{'content-type':'text/html'}})), e=>!e.message.includes('DOCTYPE')&&e.message.includes('No se pudo conectar'));
  await assert.rejects(api.readApiResponse(new Response('{bad',{headers:{'content-type':'application/json'}})), e=>!e.message.includes('JSON'));
  await assert.rejects(api.readApiResponse(Response.json({error:'La solicitud ya no existe.'},{status:409})), /La solicitud ya no existe/);
  for(const [file,name,field] of [['public-donations','PublicDonations','offers'],['donations-view','DonationsView','donations']]){
    const effects=[],timers=[],updates=[];
    let requests=0;
    const exported={};
    vm.runInNewContext(compile(`components/app/${file}.tsx`),{exports:exported,Error,console,
      setTimeout(fn,delay){timers.push({fn,delay});return timers.length;},clearTimeout(){},
      fetch:async()=>++requests===2?new Response('<!DOCTYPE html>',{status:502,headers:{'content-type':'text/html'}}):Response.json({[field]:[]}),
      require(path){
        if(path==='react')return {useState:value=>[typeof value==='function'?value():value,next=>updates.push(next)],useRef:current=>({current}),useEffect:fn=>effects.push(fn)};
        if(path==='react/jsx-runtime')return {jsx:()=>null,jsxs:()=>null};
        if(path==='@/lib/api-response')return api;
        return {};
      }
    });
    exported[name]({userId:1,mode:'requests',revision:0,onContact:async()=>{},onSearch:async()=>[],onCreate:async()=>{}});
    const cleanups=effects.map(fn=>fn());
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(timers.length,1);assert.equal(timers[0].delay,8000);
    updates.length=0;
    await timers.shift().fn();
    assert.equal(requests,2);
    assert.ok(!updates.some(value=>typeof value==='string'&&value.length>0),'Transient HTML errors must not replace the last valid list or empty state');
    assert.equal(timers.length,1,'Refreshes must be scheduled sequentially');
    await timers.shift().fn();
    assert.equal(requests,3);
    cleanups.forEach(fn=>fn?.());
  }
  console.log('PASS: safe response parsing, stable empty states after intermittent HTML failures, recovery and sequential polling in both donation views.');
})().catch(error=>{console.error(error);process.exitCode=1;});
