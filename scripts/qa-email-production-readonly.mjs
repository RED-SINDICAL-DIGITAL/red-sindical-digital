// Read-only production evidence. No account credentials, POSTs, or mutations.
const endpoint='https://uadav-api.uadavstream.workers.dev/api/access/email/status';
const page='https://uadavstream.com.ar/entrar-correo.html';
const receiver='https://uadavstream.com.ar/account-email-version.json';
async function check(url){
 try{
  const response=await fetch(url,{method:'GET',redirect:'manual',headers:{'Accept':'application/json, text/html;q=0.9'},signal:AbortSignal.timeout(12000)});
  const body=(await response.text()).slice(0,4000);
  return {http:response.status,body,contentType:response.headers.get('content-type')||''};
 }catch(error){return {http:null,error:String(error?.message||error)}}
}
const [api,html,version]=await Promise.all([check(endpoint),check(page),check(receiver)]);
let status={};
try{status=JSON.parse(api.body||'{}')}catch{}
let receiverStatus={};try{receiverStatus=JSON.parse(version.body||'{}')}catch{}
const available=api.http===200&&status.scope==='account-email-production'&&status.installed===true&&status.enabled===true;
const evidence={
 productionEmail:{http:api.http,installed:status.installed??null,enabled:status.enabled??null,qa_verification:status.qa_verification??null,qa_login:status.qa_login??null,error:api.error||(!api.http?'unavailable':api.http!==200?'HTTP_'+api.http:null)},
 frontend:{http:html.http,accessPagePresent:html.http===200&&/id="accountEmailBootstrap"/.test(html.body),error:html.error||null},
 receiver:{http:version.http,version:receiverStatus.version||null,purpose:receiverStatus.purpose||null,error:version.error||null},
 verdict:available?'ENABLED':'NOT_CONFIRMED_ENABLED'
};
console.log('PRODUCTION EMAIL READONLY STATUS '+JSON.stringify(evidence));
if(!available)process.exitCode=1;
