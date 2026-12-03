const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('bolsa-trabajo.html','utf8');
test('only the canonical optional disclosure owns the publication fields',()=>{
 const detail=html.match(/<details[^>]+id="jobPublishExtras"[^>]*>[\s\S]*?<\/details>/);
 assert.ok(detail);
 assert.equal([...html.matchAll(/id="jobPublishExtras"/g)].length,1);
 assert.doesNotMatch(html,/job-extra-fields|Más detalles \(opcional\)/);
 for(const id of ['pubJobRubro','pubJobCiudad','pubJobFecha','pubJobDeadline','pubJobEmail','pubJobNombre','pubJobApellido','pubJobEntidad','pubJobLogo']){
   assert.ok(detail[0].includes('id="'+id+'"'),id);
   assert.equal(html.split('id="'+id+'"').length,2,id);
 }
 assert.ok(html.includes("const save=document.getElementById('applyReceiptSave')"));
 assert.ok(html.includes("email.setAttribute('aria-describedby','jobEmailHelp')"));
});
