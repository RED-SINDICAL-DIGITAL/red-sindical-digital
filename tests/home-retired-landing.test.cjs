const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('index-v117.html','utf8');
test('explore never queries the retired, unauthorized public/landing endpoint',()=>{
 assert.doesNotMatch(source,/['"`]public\/landing['"`]/);
 assert.doesNotMatch(source,/API\s*\+\s*['"`]public\/landing/);
});
test('home hero still reads current public landing configuration',()=>{
 assert.match(source,/async function applyAdminHome\(\)/);
 assert.match(source,/cfg\('landing_config'\)/);
 assert.match(source,/applyHero\(\{\.\.\.x/);
 const start=source.indexOf('loadArtists();loadEvents();');
 assert.ok(start>=0,'Home must start the artist and confirmed event loaders');
 const boot=source.slice(start,source.indexOf('})();',start));
 assert.match(boot,/loadRadios\(\);loadJobs\(\);loadMedia\(\)/);
 assert.match(boot,/addEventListener\('pageshow',event=>\{if\(event.persisted\)revalidateHomeEventSurfaces\(\)\}\)/);
 assert.match(boot,/addEventListener\('visibilitychange',\(\)=>\{if\(!document.hidden\)revalidateHomeEventSurfaces\(\)\}\)/);
});
test('home hero playback, discovery and slider controls remain intact',()=>{
 for(const key of ['id="heroTitle"','id="heroPrimary"','id="heroSecondary"','id="heroPause"','id="heroControls"'])assert.ok(source.includes(key),key);
});
