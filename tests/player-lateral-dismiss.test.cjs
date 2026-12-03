const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.html','utf8');
function setup({mobile=true,mode='expanded',theater=false}={}){
 let closed=0,folded=0,shown=0;
 const events={}, media={classList:{contains:k=>mode===k},addEventListener:(k,fn)=>events[k]=fn};
 const context={media,currentMedia:{},document:{body:{classList:{contains:()=>theater}},getElementById:()=>null},matchMedia:()=>({matches:mobile}),closeContent:()=>closed++,setMediaMode:k=>k==='mini'?folded++:shown++};
 vm.runInNewContext(app.slice(app.indexOf('function mediaHorizontalDismiss'),app.indexOf("$('radioPlay').onclick",app.indexOf('function mediaHorizontalDismiss'))),context);
 const swipe=(dx,dy,target='tools',canceled=false)=>{
  const hit={closest:s=>(s==='.tools'&&target==='tools'||s==='.mediaCopy'&&target==='copy'||s.includes('button,input')&&target==='button'||s.includes('[role="slider"]')&&target==='slider')?{}:null};
  events.touchstart({target:hit,touches:[{identifier:5,clientX:100,clientY:100}]});
  if(canceled)events.touchcancel();
  events.touchend({touches:[],changedTouches:[{identifier:5,clientX:100+dx,clientY:100+dy}]});
 };
 return {swipe,result:()=>({closed,folded,shown})};
}
test('clear lateral touches close left and right, like the close button',()=>{for(const dx of [-95,95]){const t=setup();t.swipe(dx,10);assert.equal(t.result().closed,1);}});
test('mini player allows lateral close from its text strip',()=>{const t=setup({mode:'mini'});t.swipe(95,6,'copy');assert.equal(t.result().closed,1)});
test('buttons, timeline, video area, short and canceled moves do not close playback',()=>{const t=setup();for(const target of ['button','slider','video','copy'])t.swipe(105,1,target);t.swipe(28,0);t.swipe(95,0,'tools',true);assert.equal(t.result().closed,0)});
test('vertical movement retains minimize and restore; desktop and theater do not close laterally',()=>{const x=setup();x.swipe(5,100);assert.equal(x.result().folded,1);const y=setup({mode:'mini'});y.swipe(5,-100,'copy');assert.equal(y.result().shown,1);for(const options of [{mobile:false},{theater:true}]){const q=setup(options);q.swipe(95,0);assert.equal(q.result().closed,0)}});
