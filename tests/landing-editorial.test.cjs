const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const model=require('../uadav-landing-content.js');
const html=fs.readFileSync(require('node:path').join(__dirname,'../promo.html'),'utf8');
test('new editorial blocks exist and saved off switches stay off',()=>{
 const old=['hero','discover','creators','work','advertising','devices','faq'].map(id=>({id,enabled:id!=='work'}));
 const sections=model.blockOrder({blocks:old});
 assert.deepEqual(sections.map(x=>x.id),['hero','videos','discover','devices','benefits','creators','work','advertising','faq']);
 assert.equal(sections.find(x=>x.id==='work').enabled,false);
 assert.deepEqual(model.blockOrder({blocks:[{id:'devices',enabled:false},{id:'hero'}]}).slice(0,2),[{id:'devices',enabled:false},{id:'hero',enabled:true}]);
 for(const {id} of sections)assert.ok(html.includes('data-landing-block="'+id+'"'));
});
test('exact previous default copy updates but custom editor copy remains',()=>{
 assert.match(model.values({landing_page:{values:{devices_2:'Entrá. Explorá.\nHacela tuya.'}}}).devices_2,/cuando quieras/);
 assert.equal(model.values({landing_page:{values:{devices_2:'Mi título'}}}).devices_2,'Mi título');
 assert.equal(model.values({landing_page:{values:{faq_1:'Antes de entrar'}}}).faq_1,'Centro de ayuda');
});
test('public entry and account destinations are distinct; no store badge or imported subscription',()=>{
 assert.match(html,/data-enter href="\/app\.html\?view=%2Fusuario\.html%3Fvista%3Dcuenta"/);
 assert.match(html,/data-enter href="\/app\.html\?view=%2Findex-v117\.html"/);
 assert.match(html,/aria-controls="editorialDrawer"/);
 assert.doesNotMatch(html,/play\.google\.com|suscribite|teatrix\.com/i);
});
