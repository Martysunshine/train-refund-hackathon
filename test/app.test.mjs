import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import worker,{calculateRefund,normalizeRun} from '../worker/index.js';
const req=(path,options)=>new Request('https://bahnrefund.test'+path,options);
test('compensation thresholds, minimum payout and return fares',()=>{
 for(const [delay,amount] of [[0,0],[59,0],[60,20],[119,20],[120,40],[121,40]])assert.equal(calculateRefund(80,delay).amount,amount);
 assert.deepEqual(calculateRefund(80,120,'return'),{fare:40,rate:.5,amount:20,payable:true});
 assert.equal(calculateRefund(15.99,60).payable,true); // rounded to €4
 assert.equal(calculateRefund(15,60).payable,false);
 assert.equal(calculateRefund(16,60).payable,true);
 assert.throws(()=>calculateRefund(80,-1));assert.throws(()=>calculateRefund(NaN,120));assert.throws(()=>calculateRefund(80,120,'pass'));
});
test('only observed arrival times produce a recorded delay',()=>{
 const out=normalizeRun({source:'archive',stops:[{station:{id:'1',name:'A'},arrival:{scheduled:'2026-11-01T12:00:00+01:00',actual:'2026-11-01T14:00:00+01:00',delay:900}},{station:{name:'B'},arrival:{delay:120}},{station:{name:'C'},cancelled:true,arrival:{scheduled:'2026-11-01T12:00:00Z',actual:'2026-11-01T13:00:00Z'}}]});
 assert.equal(out.stops[0].delay,120);assert.equal(out.stops[1].delay,null);assert.equal(out.stops[1].actual,null);assert.equal(out.stops[2].cancelled,true);
 assert.throws(()=>normalizeRun({stops:4}));
});
test('no-key manual fallback and validation do not call external API',async()=>{
 const response=await worker.fetch(req('/api/runs?train=ICE611&date=2026-11-01'));
 assert.equal(response.status,503);assert.match((await response.json()).error,/manually/);
 for(const path of ['/api/runs?train=https://evil.test&date=2026-11-01','/api/runs?train=ICE611&date=2026-02-30','/api/runs?train=ICE611&date=2099-11-01'])assert.equal((await worker.fetch(req(path))).status,400);
 assert.equal((await worker.fetch(req('/api/runs?train=ICE611&date=2026-11-01',{headers:{origin:'https://evil.test'}}))).status,403);
});
test('API uses fixed upstream host and a server-only Bearer key',async()=>{
 const original=globalThis.fetch;
 try{globalThis.fetch=async(url,options)=>{assert.equal(url,'https://developer.bahnhoftafel.de/v1/trains/ICE_611/runs/2026-11-01');assert.equal(options.headers.Authorization,'Bearer test-secret');assert.equal(options.redirect,'manual');return Response.json({stops:[{station:{name:'Munich'},arrival:{scheduled:'2026-11-01T12:00:00Z',actual:'2026-11-01T14:00:00Z'}}]});};
 const response=await worker.fetch(req('/api/runs?train=ICE%20611&date=2026-11-01'),{BT_SCHLUESSEL:'test-secret'});
 assert.equal(response.status,200);const body=await response.text();assert.match(body,/120/);assert.doesNotMatch(body,/test-secret/);
 for(const code of [302,401,404,429,500]){globalThis.fetch=async()=>new Response('upstream secret',{status:code});const r=await worker.fetch(req('/api/runs?train=ICE611&date=2026-11-01'),{BT_SCHLUESSEL:'test-secret'});assert.equal(r.status,code===404?404:code===429?429:502);assert.doesNotMatch(await r.text(),/upstream secret|test-secret/);}
 }finally{globalThis.fetch=original;}
});
test('HTML and client parse, light mode, private response headers',async()=>{
 const response=await worker.fetch(req('/'));assert.equal(response.status,200);assert.match(response.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);assert.match(await response.text(),/color-scheme:light/);
 const js=await(await worker.fetch(req('/app.js'))).text();new vm.Script(js);assert.match(js,/function calculateRefund/);assert.doesNotMatch(js,/bt_replace|test-secret/);
 assert.equal((await worker.fetch(req('/missing'))).status,404);assert.equal((await worker.fetch(req('/',{method:'POST'}))).status,405);
 assert.equal(await(await worker.fetch(req('/',{method:'HEAD'}))).text(),'');
});
test('Vercel adapter preserves HTML, JS and API routing',async()=>{
 const {default:handler}=await import('../api/index.js');
 for(const [path,expectedStatus,expectedText] of [['/',200,'BahnRefund'],['/app.js',200,'calculateRefund'],['/api/health',200,'archiveConfigured'],['/missing',404,'Not found'],['/api/runs?train=evil&date=2026-11-01',400,'valid past']]){
  let status,headers,body;
  await handler({url:path,method:'GET',headers:{host:'bahnrefund.test'}},{writeHead(s,h){status=s;headers=h;},end(b){body=String(b);}});
  assert.equal(status,expectedStatus);assert.match(body,new RegExp(expectedText));assert.equal(headers['x-content-type-options'],'nosniff');
 }
});
