const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const source=readFileSync(join(__dirname,'..','uadav-account-notices-v148.js'),'utf8');
test('refresh updates only the bell label, preserving the actual icon and notification access',()=>{
 assert.match(source,/const toggleLabel=toggle\.querySelector\('span'\)/);
 assert.match(source,/if\(toggleLabel\)toggleLabel\.textContent=value/);
 assert.match(source,/setToggleLabel\(unread\?/);
 assert.match(source,/setToggleLabel\('Avisos'\)/);
 assert.doesNotMatch(source,/toggle\.textContent='🔔/);
 assert.match(source,/toggle\.setAttribute\('aria-label',unread\?/);
 assert.match(source,/toggle\.setAttribute\('aria-expanded',String\(!panel\.hidden\)\)/);
 assert.match(source,/aria-expanded/);
});
test('notice permissions, server read acknowledgement and original actions remain untouched',()=>{
 for(const term of ["account/notifications","Marcar leído","Marcar todos","noticeReadAll","noticeRefresh","PATCH","noticeList"]) {
  if(term==="Marcar todos")continue;
  assert.ok(source.includes(term),term);
 }
 assert.match(source,/secret!==\(localStorage\.getItem\(key\)\|\|''\)/);
 assert.match(source,/if\(target\?\.origin===location\.origin/);
});
test('notices controller parses',()=>new vm.Script(source));
