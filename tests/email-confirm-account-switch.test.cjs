const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const code=readFileSync(join(__dirname,'..','uadav-account-email.js'),'utf8');

test('a mail link cannot silently replace an already-open account',async()=>{
 const nodes=Object.fromEntries(['requestEmail','confirmEmail','changeEmail','accountEmail','emailConsent','importLocal','emailProof','emailForm','importLocalRow','emailTitle','emailStatus','emailExit'].map(id=>[id,{disabled:false,hidden:false,value:'',checked:false,textContent:''}]));
 let confirmations=0,requests=0;
 const intent={id:'123e4567-e89b-42d3-a456-426614174000',purpose:'access',token:'f'.repeat(64)};
 const context={
   location:{origin:'https://uadav-stream-staging.pages.dev'},
   window:{UADAVAccount:{code:()=> 'UAD-EXISTING'},UADAVAccountEmailIntent:{take:()=>intent,clear(){}}},
   document:{getElementById:id=>nodes[id]},
   addEventListener(){},
   fetch(){requests++;throw Error('must not redeem after cancel')},
   confirm:message=>{confirmations++;assert.match(message,/puede abrir otra cuenta/);assert.match(message,/no se trasladan automáticamente/);return false},
   clearTimeout,setTimeout,
   navigator:{userAgent:'Desktop'}
 };
 vm.runInNewContext(code,context);
 assert.equal(nodes.emailProof.hidden,false);
 await nodes.confirmEmail.onclick();
 assert.equal(confirmations,1);
 assert.equal(requests,0);
 assert.equal(nodes.confirmEmail.disabled,false);
});

test('link redemption keeps per-account credential and identity guards',()=>{
 assert.match(code,/if\(\(service\?\.code\(\)\|\|''\)!==actor\)/);
 assert.match(code,/intent\.purpose==='verify'\?actor:''/);
 assert.match(code,/new_device_secret:candidate/);
 assert.match(code,/result\.new_account===true/);
 assert.match(code,/result\.new_account===false/);
});
