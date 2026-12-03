const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('uadav-video-feedback-v151.js','utf8');
function setup(){
 const box={window:{},document:{getElementById:()=>null}};vm.runInNewContext(src,box);
 const pending=new Map();let seq=0,last;
 const fx=box.window.UADAVVideoFeedback.createFeedback({render:s=>{last=s},schedule:fn=>{pending.set(++seq,fn);return seq},cancel:id=>pending.delete(id)});
 return {fx,last:()=>last,pending,fire(){const entry=pending.entries().next().value;assert.ok(entry);pending.delete(entry[0]);entry[1]()}};
}
test('ready does not cancel timeout before playback',()=>{const h=setup();h.fx.ready();h.fire();assert.equal(h.last().retry,true)});
test('repeated waiting states cannot postpone or hide recovery',()=>{const h=setup();h.fx.state(5);h.fx.state(3);h.fx.state(3);assert.equal(h.pending.keys().next().value,1);h.fire();h.fx.state(3);assert.equal(h.last().retry,true);assert.equal(h.pending.size,0)});
test('playing and paused never show an unnecessary retry',()=>{const h=setup();h.fx.state(1);h.fx.ready();assert.equal(h.pending.size,0);assert.equal(h.last().text,'Reproduciendo');h.fx.state(2);assert.equal(h.pending.size,0);assert.equal(h.last().retry,false)});
test('a new buffering period after playing gets its own timeout',()=>{const h=setup();h.fx.state(1);h.fx.state(3);assert.equal(h.pending.keys().next().value,2);h.fire();assert.equal(h.last().retry,true)});
test('autoplay restriction, provider errors, and close preserve their existing behavior',()=>{const h=setup();h.fx.blocked();assert.equal(h.pending.size,0);assert.match(h.last().text,/Tocá reproducir/);h.fx.error(150);assert.equal(h.last().retry,false);h.fx.error(0);assert.equal(h.last().retry,true);h.fx.state(3);h.fx.dispose();assert.equal(h.pending.size,0)});
