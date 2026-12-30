const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('en-vivo.html','utf8'),helpers=html.slice(html.indexOf('function officialLiveState('),html.indexOf('function card(')),code=helpers+html.slice(html.indexOf('let liveBusy=false;'),html.indexOf('boot();</script>'));
async function run(modules,failure='',payloads={}){const nodes={},calls=[];const ctx={window:{parent:{PlatformBrandReady:Promise.resolve(),PlatformModules:modules}},Date,arr:x=>x,card:x=>'CARD '+(x.nombre||x.title||''),esc:String,ytId:()=>'',get:async path=>{calls.push(path);if(path.startsWith(failure)&&failure)throw Error('offline');const supplied=Object.entries(payloads).find(([prefix])=>path.startsWith(prefix));if(supplied)return supplied[1];return path.startsWith('radios')?[{id:'A',nombre:'Radio disponible'}]:[]},document:{getElementById:id=>nodes[id]||=( {value:'',setAttribute(k,v){this[k]=v},innerHTML:'',textContent:'',hidden:false,disabled:false,querySelectorAll:()=>[]}),querySelectorAll:()=>[]}};vm.createContext(ctx);vm.runInContext(code,ctx);await ctx.boot();return {nodes,calls}}
test('radio-only instance does not query disabled TV sources',async()=>{const {nodes,calls}=await run({radio:true,iptv:false});assert.equal(calls.length,1);assert.ok(calls[0].startsWith('radios'));assert.match(nodes.liveRadios.innerHTML,/Radio disponible/);assert.equal(nodes.liveRetry.hidden,true)});
test('one failed source preserves available radio and offers retry',async()=>{const {nodes}=await run({radio:true,iptv:true},'senales_oficiales');assert.equal(nodes.liveRetry.hidden,false);assert.match(nodes.official.innerHTML,/No pudimos consultar/);assert.match(nodes.liveRadios.innerHTML,/Radio disponible/);assert.match(nodes.liveStatus.textContent,/Parte de En vivo/)});
test('a video ID alone does not assert a verified live broadcast',()=>{const fn=helpers+html.slice(html.indexOf('function card('),html.indexOf('function openItem(')),ctx={esc:String,ytId:()=>'',thumb:()=>'/cover.svg'};vm.createContext(ctx);vm.runInContext(fn,ctx);assert.doesNotMatch(ctx.card({video_id:'abcdefghijk'}),/● EN VIVO/);assert.match(ctx.card({video_id:'abcdefghijk',is_live:true}),/● EN VIVO/)});
test('hidden and disabled radio states do not leak into the public live cards',async()=>{const {nodes}=await run({radio:true,iptv:true},'',{radios:[{nombre:'Visible',estado:'active'},{nombre:'QA hidden',estado:'hidden'},{nombre:'Disabled',active:false}],senales_oficiales:[{nombre:'Señal pública',activa:true},{nombre:'Señal oculta',estado:'oculto'}]});assert.match(nodes.liveRadios.innerHTML,/Visible/);assert.doesNotMatch(nodes.liveRadios.innerHTML,/QA hidden|Disabled/);assert.match(nodes.official.innerHTML,/Señal pública/);assert.doesNotMatch(nodes.official.innerHTML,/Señal oculta/)});
test('radio and official cards render without calling the paused detector',async()=>{
 const {nodes,calls}=await run({radio:true,iptv:true},'',{senales_oficiales:[{nombre:'Señal inmediata'}],radios:[{nombre:'Radio inmediata'}]});
 assert.match(nodes.liveRadios.innerHTML,/Radio inmediata/);
 assert.match(nodes.official.innerHTML,/Señal inmediata/);
 assert.equal(calls.length,2);
 assert.ok(calls.every(path=>!path.startsWith('public/')));
 assert.match(nodes.liveStatus.textContent,/detección automática está en pausa/);
 assert.equal(nodes.liveRetry.disabled,false);
});
test('a manually registered signal never gets a live badge, even if an old flag is present',()=>{
 const fn=helpers+html.slice(html.indexOf('function card('),html.indexOf('function openItem(')),ctx={esc:String,ytId:()=>'',thumb:()=>'/cover.svg'};
 vm.createContext(ctx); vm.runInContext(fn,ctx);
 const result=ctx.card({video_id:'abcdefghijk',registration_origin:'manual',is_live:true,live_now:true});
 assert.match(result,/SEÑAL/);
 assert.doesNotMatch(result,/● EN VIVO/);
 assert.match(result,/data-is-live="false"/);
});
