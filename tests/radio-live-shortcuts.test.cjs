const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const studio=readFileSync('radio-studio.html','utf8');
const live=readFileSync('en-vivo.html','utf8');
test('Radio Studio shortcuts follow the actual headings without changing IDs',()=>{
 const start=studio.indexOf('<nav class="studio-sections"'),end=studio.indexOf('</nav>',start);
 assert.ok(start>=0&&end>start);
 const links=[...studio.slice(start,end).matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(links,['requestsHeading','modeHeading','moderationHeading','chatHeading']);
 assert.deepEqual(links.map(id=>studio.indexOf('id="'+id+'"')).every((pos,i,all)=>pos>=0&&(i===0||pos>all[i-1])),true);
 for(const id of ['station','filter','requests','modeSelect','saveMode','moderationItems','chatMessages','chatMessage','signin'])assert.ok(studio.includes('id="'+id+'"'),id);
});
test('En vivo preserves TV and radio navigation and playable sections',()=>{
 assert.match(live,/<nav class="live-formats"[^>]*>/);
 for(const id of ['transmisiones','radios','official','liveRadios','verified','linked'])assert.ok(live.includes('id="'+id+'"'),id);
 assert.match(live,/href="#transmisiones"/);
 assert.match(live,/href="#radios"/);
});

test('Radio Studio mobile shortcuts remain reachable without wrapping the whole page',()=>{
 assert.match(studio,/@media\(max-width:560px\)\{\.studio-sections\{flex-wrap:nowrap;overflow-x:auto;/);
 assert.match(studio,/\.studio-sections a\{flex:none;white-space:nowrap;/);
 assert.match(studio,/\.studio-sections a\{display:inline-flex;align-items:center;min-height:44px;/);
 assert.match(studio,/\.studio-sections a:focus-visible\{outline:2px solid currentColor;/);
});
