'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const script=fs.readFileSync('uadav-profile-email.js','utf8');
function element(){return {children:[],append(...v){this.children.push(...v)},prepend(...v){this.children.unshift(...v)}}}
async function simulate({origin='https://uadavstream.com.ar',linked=false,installed=true,enabled=true,isJobs=false}={}){
 const settings=element(),jobs=element(),requests=[];
 const tasks={before(){assert.fail('Email panel cannot mount outside the visible account pane')},after(){assert.fail('Account settings expected')}};
 const document={createElement:element,querySelector:s=>s==='#profileSettings .settings-grid'?settings:null,getElementById:id=>isJobs?(id==='recoveryDetails'?jobs:null):(id==='profileTasks'?tasks:null)};
 vm.runInNewContext(script,{document,location:{origin},window:{UADAVAccount:{state:()=>({linked})}},addEventListener(){},fetch:async (url,opts)=>{requests.push({url,opts});return {ok:true,json:async()=>({installed,enabled})}}});
 await new Promise(resolve=>setImmediate(resolve));
 return {settings,jobs,requests,panel:(isJobs?jobs:settings).children[0]};
}
test('profile email access is visible in Account on the production route, not in hidden legacy home',async()=>{
 const {panel,requests}=await simulate();
 assert.equal(panel.hidden,false);assert.equal(panel.children[2].textContent,'Entrar con mi correo');assert.equal(panel.children[2].href,'/entrar-correo.html');
 assert.equal(requests[0].url,'https://uadav-api.uadavstream.workers.dev/api/access/email/status');
 assert.equal(requests[0].opts.credentials,'omit');
});
test('staging keeps its own status endpoint, and disabled email leaves the alternate instructions',async()=>{
 const {panel,requests}=await simulate({origin:'https://uadav-stream-staging.pages.dev',enabled:false,linked:true});
 assert.equal(panel.children[2].textContent,'Correo de mi cuenta');assert.equal(panel.children[2].hidden,true);
 assert.match(panel.children[1].textContent,/temporalmente deshabilitado/);
 assert.equal(requests[0].url,'https://uadav-api-staging.uadavstream.workers.dev/api/access/email/status');
});
test('job recovery stays in its original container, and unknown origins do not make requests',async()=>{
 const job=await simulate({isJobs:true});
 assert.match(job.panel.children[1].textContent,/correo de contacto público/);
 const unrelated=await simulate({origin:'https://preview.example'});
 assert.equal(unrelated.panel,undefined);assert.equal(unrelated.requests.length,0);
});
