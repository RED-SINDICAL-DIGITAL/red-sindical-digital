const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const source=readFileSync(join(__dirname,'..','uadav-profile-email.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function setup(){
 const events=new Map(),values=new Map([['uadav_account_access_v1','UAC-ORIGINAL']]);
 const tasks={before(node){this.panel=node}},recovery={prepend(node){this.panel=node}};
 const create=tag=>({tag,hidden:false,style:{},children:[],append(...nodes){this.children.push(...nodes)},setAttribute(){},textContent:''});
 const document={getElementById:id=>id==='profileTasks'?tasks:id==='recoveryDetails'?recovery:null,createElement:create};
 const responses=[];
 let linked=true;
 const fetch=(url,options)=>new Promise(resolve=>responses.push({url,options,resolve}));
 const context={location:{origin:'https://uadav-stream-staging.pages.dev'},document,
   localStorage:{getItem:k=>values.get(k)||null},
   window:{UADAVAccount:{state:()=>({linked})}},
   fetch,addEventListener:(name,listener)=>events.set(name,listener)};
 vm.runInNewContext(source,context);
 return {tasks,values,responses,events,setLinked:v=>linked=v};
}
test('server-verified account changes copy without changing account permissions',async()=>{
 const s=setup();
 assert.equal(s.responses.length,1);
 s.responses.shift().resolve({ok:true,json:async()=>({installed:true,enabled:true})});
 await flush();await flush();
 assert.equal(s.responses.length,1);
 s.responses.shift().resolve({ok:true,json:async()=>({identity:{verified:false}})});
 await flush();await flush();
 const panel=s.tasks.panel,description=panel.children[1],button=panel.children[2];
 assert.match(description.textContent,/Todavía falta verificar el correo/);
 assert.equal(button.textContent,'Verificar mi correo');
 s.events.get('uadav:account')();
 assert.equal(s.responses.length,1);
 s.responses.shift().resolve({ok:true,json:async()=>({identity:{verified:true}})});
 await flush();await flush();
 assert.match(description.textContent,/Tu correo ya está verificado/);
 assert.equal(button.textContent,'Entrar o cambiar mi correo');
});
test('stale verification response cannot repaint after account switch',async()=>{
 const s=setup();
 s.responses.shift().resolve({ok:true,json:async()=>({installed:true,enabled:true})});
 await flush();await flush();
 const old=s.responses.shift();
 s.values.set('uadav_account_access_v1','UAC-OTHER');
 s.events.get('uadav:account')();
 const next=s.responses.shift();
 next.resolve({ok:true,json:async()=>({identity:{verified:false}})});
 await flush();await flush();
 old.resolve({ok:true,json:async()=>({identity:{verified:true}})});
 await flush();await flush();
 assert.match(s.tasks.panel.children[1].textContent,/Todavía falta verificar el correo/);
 assert.equal(s.tasks.panel.children[2].textContent,'Verificar mi correo');
});
