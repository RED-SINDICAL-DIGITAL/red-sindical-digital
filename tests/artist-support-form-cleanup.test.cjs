const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const html=readFileSync('gestionar-artista.html','utf8');
test('artist contact/support keeps four payment methods and separates retired promotional fields',()=>{
 for(const id of ['supKofi','supCafecito','supMercadoPago','supPaypal','supportEnabled','chatEnabled','marketEnabled'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.ok(!html.includes('id="presskitEnabled"'));
 assert.match(html,/presskit_enabled:artist\.presskit_enabled!==false/); // Legacy flag retained during backend compatibility window.
 assert.ok(!html.includes('id="supFanclub"'));
 assert.ok(!html.includes('id="supMerch"'));
 assert.ok(!html.includes('★ PRO activo'));
 assert.match(html,/<h1>Contacto y apoyo<\/h1><p>Elegí cómo recibir aportes/);
});
test('existing historic store and fanclub links remain preserved on support save',()=>{
 assert.match(html,/const preserved=links\.filter\(x=>x&&\['merch','fanclub'\]/);
 assert.match(html,/\.\.\.preserved\]/);
 assert.ok(!html.includes("'fanclub','Fan club','supFanclub'"));
 assert.ok(!html.includes("'merch','Tienda / Merch','supMerch'"));
});
test('frontend keeps authenticated artist access without paid PRO restriction',()=>{
 assert.ok(html.includes("else if(tab==='comunidad'){const links="));
 assert.ok(!html.includes("else if(tab==='comunidad'){if(!pro)"));
 assert.ok(html.includes("post('artista/access',data)"));
 assert.ok(html.includes('access?.account_linked'));
});
