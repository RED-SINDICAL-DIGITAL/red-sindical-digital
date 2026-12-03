const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const e=fs.readFileSync('publicar-evento.html','utf8'), j=fs.readFileSync('bolsa-trabajo.html','utf8');
function form(html,id){return html.match(new RegExp('<form id="'+id+'"[^>]*>([\\s\\S]*?)</form>'))[1]}
function check(html,formId,detailsId,essentials,optionals){
 const content=form(html,formId),start=content.indexOf('id="'+detailsId+'"'),end=content.indexOf('</details>',start);
 assert.ok(start>0&&end>start);assert.doesNotMatch(content.slice(content.lastIndexOf('<details',start),content.indexOf('>',start)),/\bopen\b/);
 for(const id of essentials){assert.ok(content.includes('id="'+id+'"'));assert.ok(!content.slice(start,end).includes('id="'+id+'"'));}
 for(const id of optionals){assert.equal(content.split('id="'+id+'"').length,2);assert.ok(content.slice(start,end).includes('id="'+id+'"'));}
 assert.match(html,/addEventListener\('invalid',e=>\{const group=e.target.closest\('#/);
}
test('event form keeps essentials visible and preserves optional fields',()=>{
 check(e,'form','eventExtras',['title','category','description','date','time','venue','city','free','tickets','email','poster','terms'],['subcategory','organizer','short','address','province','country','currency','priceFrom','priceTo','ticketing','whatsapp','cover','trailer','instagram','gallery','featured','functions']);
 assert.match(e,/id="country" value="Argentina"/);assert.match(e,/id="currency" value="ARS"/);
});
test('job publication shows essential inputs and groups additional details',()=>{
 check(j,'jobPostForm','jobPublishExtras',['pubJobTitulo','pubJobDescripcion','pubJobContacto'],['pubJobRubro','pubJobCiudad','pubJobFecha','pubJobDeadline','pubJobEmail','pubJobNombre','pubJobApellido','pubJobEntidad','pubJobLogo']);
 assert.match(form(j,'applyForm'),/id="applyConsent" type="checkbox" required/);
});
test('inline scripts still parse',()=>{
 for(const html of [e,j])for(const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);
});
