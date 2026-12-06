import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {sqliteD1} from './sqlite-d1.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(await readFile(new URL('../worker.js',import.meta.url),'utf8')).toString('base64'));
const host='http://127.0.0.1:8868',api='https://uadav-api-staging.uadavstream.workers.dev';
const server=spawn('python3',['-m','http.server','8868','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 for(let tries=0;tries<60;tries++){try{if((await fetch(host+'/admin.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
 for(const [width,missing] of [[390,false],[1365,false],[390,true]]){
  const DB=sqliteD1(),page=await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'});
  try{
   const students=[{id:'ART-DEMO-A',nombre:'Ficha privada de prueba',visible:false,estado:'oculto',afiliado_verificado:false},{id:'ART-DEMO-B',nombre:'Ficha vecina',visible:true,estado:'publicado',afiliado_verificado:true}];
   const snapshot=JSON.stringify(students),kv=new Map([['artistas',snapshot]]),writes=[],errors=[],planned=[];
   const env={DB,ADMIN_KEY:'QA-UNICA-NO-REAL',UADAV_DB:{get:async k=>kv.get(k)??null,put:async(k,v)=>{writes.push(k);kv.set(k,v)}}};
   await DB.prepare('CREATE TABLE settings(key TEXT PRIMARY KEY,value_json TEXT NOT NULL,updated_at TEXT NOT NULL)').run();
   await DB.prepare('CREATE TABLE audit_log(actor_type TEXT,actor_name TEXT,action TEXT,entity_type TEXT,entity_id TEXT,meta_json TEXT,created_at TEXT)').run();
   await page.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging';});
   page.on('pageerror',err=>errors.push(err.message));
   await page.route('**/*',async route=>{
    const a=route.request(),u=new URL(a.url()), method=a.method();
    if(u.origin===host)return (method==='GET'?route.continue():route.abort());
    if(u.origin!==api)return route.abort();
    if(method!=='GET'&&method!=='OPTIONS'){
     planned.push([u.pathname,method,JSON.parse(a.postData()??'{}')]);
     if(u.pathname!=='/api/admin/artist-affiliation'||method!=='PUT')return route.abort();
    }
    if(missing&&u.pathname==='/api/admin/artist-affiliation'){
     return route.fulfill({status:404,json:{error:'Ruta no encontrada'},headers:{'access-control-allow-origin':'*'}});
    }
    const req=new Request(a.url(),{method,headers:a.headers(),...(!['GET','HEAD'].includes(method)&&a.postData()?{body:a.postData()}:{})});
    const res=await worker.fetch(req,env,{});
    await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});
   });
   await page.goto(host+'/admin.html');await page.locator('#loginKey').fill('QA-UNICA-NO-REAL');await page.locator('#loginBtn').click();await page.locator('#app').waitFor({state:'visible'});
   if(width<700)await page.locator('#mobileMenu').click();
   await page.getByRole('button',{name:'Artistas y perfiles',exact:true}).click();
   const row=page.getByRole('row',{name:/Ficha privada de prueba/});
   await row.getByRole('button',{name:'Editar',exact:true}).click();
   const editor=page.getByRole('dialog',{name:'Editar artista'});
   await editor.waitFor();
   assert.ok(await editor.getByRole('link',{name:'Ver perfil público',exact:true}).isVisible());
   assert.equal(await editor.getByText(/Press Kit|Marketplace|Tienda/i).count(),0);
   await editor.getByLabel('Nombre artístico',{exact:true}).fill('Borrador no guardado');
   page.once('dialog',d=>d.dismiss());
   await editor.getByRole('button',{name:'Editar afiliación',exact:true}).click();
   assert.equal(await editor.getByLabel('Nombre artístico',{exact:true}).inputValue(),'Borrador no guardado');
   assert.equal(planned.length,0);
   page.once('dialog',d=>d.accept());
   await editor.getByRole('button',{name:'Editar afiliación',exact:true}).click();
   if(missing){
    await page.getByText(/En esta vista no se puede confirmar ni revertir/).waitFor();
    assert.equal(await page.locator('#artistAffiliationChoice').count(),0);
    assert.equal(await page.locator('#artistAffiliationSave').count(),0);
    assert.deepEqual(planned,[]);assert.ok(!writes.includes('artistas'));assert.equal((await DB.prepare('SELECT COUNT(*) AS n FROM audit_log').first()).n,0);
    console.log('PASS Worker anterior: mensaje claro y cero intentos de escritura');continue;
   }
   const selector=page.locator('#artistAffiliationChoice');await selector.waitFor();
   assert.equal(await selector.inputValue(),'false');assert.equal(await page.evaluate(()=>document.activeElement.id),'artistAffiliationChoice');
   assert.equal(planned.length,0);
   await selector.selectOption('true');await page.getByRole('button',{name:'Confirmar afiliación',exact:true}).click();await page.locator('#modal:modal').waitFor({state:'hidden'});
   assert.match(await row.innerText(),/Afiliación confirmada/);assert.match(await row.innerText(),/Oculto/);
   await row.getByRole('button',{name:'Editar afiliación',exact:true}).click();await selector.waitFor();
   assert.equal(await selector.inputValue(),'true');await selector.selectOption('false');await page.getByRole('button',{name:'Quitar confirmación',exact:true}).click();await page.locator('#modal:modal').waitFor({state:'hidden'});
   assert.match(await row.innerText(),/Sin confirmar/);
   assert.deepEqual(planned.map(x=>[x[0],x[1],x[2].id,x[2].verified]),[['/api/admin/artist-affiliation','PUT','ART-DEMO-A',true],['/api/admin/artist-affiliation','PUT','ART-DEMO-A',false]]);
   assert.equal(kv.get('artistas'),snapshot);assert.ok(!writes.includes('artistas'));assert.deepEqual(errors,[]);
   const audit=await DB.prepare("SELECT entity_id FROM audit_log WHERE action='artist_affiliation_update' ORDER BY rowid").all();
   assert.deepEqual(audit.results.map(x=>x.entity_id),['ART-DEMO-A','ART-DEMO-A']);
   console.log('PASS confirmación y reversión sin reescribir catálogo '+width+'px');
  }finally{await page.close();DB.close();}
 }
}finally{await browser?.close();server.kill('SIGTERM');}
