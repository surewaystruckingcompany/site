import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import worker from '../worker/worker.js';
const host='https://surewaystruckingcompany.com';
const create=()=>{
 const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('../migrations/0001_quote_requests.sql',import.meta.url),'utf8'));
 const DB={prepare(q){return {bind(...params){return {async run(){const r=sql.prepare(q).run(...params);return {success:true,meta:{changes:Number(r.changes)}}},async first(){return sql.prepare(q).get(...params)}}}}}};
 const jobs=[];const env={DB,ENABLE_QUOTES:'true',SENDGRID_API_KEY:'test-only',TURNSTILE_SITE_KEY:'test-public',TURNSTILE_SECRET_KEY:'test-only',ASSETS:{async fetch(r){const p=new URL(r.url).pathname;const f=join(new URL('../public',import.meta.url).pathname,p);return existsSync(f)?new Response(r.method==='HEAD'?null:readFileSync(f),{headers:{'Content-Type':p.endsWith('.html')?'text/html':'text/plain'}}):new Response('Missing',{status:404})}}};
 return {sql,env,ctx:{waitUntil(p){jobs.push(p)}},jobs};
};
// Relative dates keep the suite valid in future calendar years.
const testDate=offset=>{const d=new Date();d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
const valid={name:'Example Request',company:'Example Co',email:'test@example.com',phone:'555-555-0100',pickup:'Bellflower CA',delivery:'Los Angeles CA',load_type:'Dry Van',weight:'2500',pickup_date:testDate(3),delivery_date:testDate(4),notes:'TEST',request_id:'3e562030-5443-4aba-9ef2-7bb8fb2ecaf3','cf-turnstile-response':'mock-token'};
const request=(fields={},origin=host)=>new Request(host+'/quote',{method:'POST',headers:{Origin:origin},body:new URLSearchParams({...valid,...fields})});
async function mock(t,{verification=true,emailStatus=202}={}){
 const calls=[];
 t.mock.method(globalThis,'fetch',async (url,opts)=>{
  if(String(url).includes('siteverify'))return Response.json({success:verification,hostname:'surewaystruckingcompany.com',action:'quote'});
  if(String(url).includes('sendgrid')){calls.push(JSON.parse(opts.body));return new Response(null,{status:emailStatus});}
  throw Error('Unexpected external request');
 });
 return calls;
}
test('homepage, SEO and old paths are served; unknown route 404',async()=>{
 const {env,ctx}=create();
 assert.match(await (await worker.fetch(new Request(host+'/'),env,ctx)).text(),/Your next shipment starts here/);
 const s=await worker.fetch(new Request(host+'/dry-van-california.html'),env,ctx);assert.equal(s.status,200);assert.match(await s.text(),/Dry van &amp; general freight/);
 assert.equal((await worker.fetch(new Request(host+'/quote'),env,ctx)).status,200);
 assert.equal((await worker.fetch(new Request(host+'/missing'),env,ctx)).status,404);
 const alias=await worker.fetch(new Request(host+'/seo-pages/los-angeles-trucking.html'),env,ctx);assert.equal(alias.status,308);assert.equal(alias.headers.get('location'),host+'/los-angeles-trucking.html');
 assert.equal((await worker.fetch(new Request('https://www.surewaystruckingcompany.com/'),env,ctx)).status,308);
});
test('preview blocks indexing and disables GA4',async()=>{const {env,ctx}=create();env.GA4_MEASUREMENT_ID='G-TEST';const r=await worker.fetch(new Request('https://test.workers.dev/site-config.json'),env,ctx);assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');assert.equal((await r.json()).ga4,'');});
test('production preview blocks lead intake even when production is enabled',async t=>{
 const calls=await mock(t),{env,ctx,sql}=create();env.ENVIRONMENT='production';
 const preview='https://sureways-site-production.example.workers.dev';
 const config=await (await worker.fetch(new Request(preview+'/site-config.json'),env,ctx)).json();
 assert.equal(config.quotesEnabled,false);assert.equal(config.turnstileSiteKey,'');
 assert.equal((await (await worker.fetch(new Request(preview+'/quote'),env,ctx)).json()).submission_enabled,false);
 const r=await worker.fetch(new Request(preview+'/quote',{method:'POST',headers:{Origin:preview},body:new URLSearchParams(valid)}),env,ctx);
 assert.equal(r.status,503);assert.equal(sql.prepare('SELECT COUNT(*) n FROM quote_requests').get().n,0);assert.equal(calls.length,0);
 assert.equal((await (await worker.fetch(new Request(host+'/quote'),env,ctx)).json()).submission_enabled,true);
});
test('disabled or missing credentials cannot pretend success',async()=>{const {env,ctx,sql}=create();delete env.SENDGRID_API_KEY;const r=await worker.fetch(request(),env,ctx);assert.equal(r.status,503);assert.equal((await r.json()).success,false);assert.equal(sql.prepare('SELECT COUNT(*) n FROM quote_requests').get().n,0);});
test('invalid fields and cross-origin submission rejected',async()=>{const {env,ctx}=create();assert.equal((await worker.fetch(request({delivery_date:testDate(2)}),env,ctx)).status,400);assert.equal((await worker.fetch(request({email:'not-an-email'}),env,ctx)).status,400);assert.equal((await worker.fetch(request({},'https://evil.example'),env,ctx)).status,403);});
test('past shipments rejected without storage or email',async t=>{
 const calls=await mock(t),{env,ctx,sql}=create();
 const r=await worker.fetch(request({pickup_date:testDate(-3),delivery_date:testDate(-2)}),env,ctx);
 assert.equal(r.status,400);assert.match((await r.json()).message,/Pickup date must be today or a future date/);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM quote_requests').get().n,0);assert.equal(calls.length,0);
});
test('same-day pickup and delivery are accepted using Pacific date',async t=>{
 const calls=await mock(t),{env,ctx,sql,jobs}=create();
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
 const today=parts.year+'-'+parts.month+'-'+parts.day;
 const r=await worker.fetch(request({pickup_date:today,delivery_date:today}),env,ctx);
 assert.equal(r.status,201);await Promise.all(jobs);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM quote_requests').get().n,1);assert.equal(calls.length,2);
});
test('failed bot verification prevents writes and emails',async t=>{const calls=await mock(t,{verification:false}),{env,ctx,sql}=create();assert.equal((await worker.fetch(request(),env,ctx)).status,403);assert.equal(sql.prepare('SELECT COUNT(*) n FROM quote_requests').get().n,0);assert.equal(calls.length,0);});
test('valid quote stored, internal alert and acknowledgement accepted, duplicate suppressed',async t=>{const calls=await mock(t),{env,ctx,sql,jobs}=create();const r=await worker.fetch(request(),env,ctx);assert.equal(r.status,201);assert.equal((await r.json()).reference,valid.request_id);await Promise.all(jobs);assert.equal(calls[0].personalizations[0].to[0].email,'sales@surewaystruckingcompany.com');assert.equal(calls[1].personalizations[0].to[0].email,valid.email);const row=sql.prepare('SELECT * FROM quote_requests').get();assert.equal(row.status,'new');assert.equal(row.notification_status,'accepted');assert.equal(row.acknowledgement_status,'accepted');const again=await worker.fetch(request(),env,ctx);assert.equal((await again.json()).duplicate,true);assert.equal(calls.length,2);});
test('provider rejection preserves lead and records failure',async t=>{await mock(t,{emailStatus:403});const {env,ctx,sql,jobs}=create();const r=await worker.fetch(request(),env,ctx);assert.equal(r.status,201);await Promise.all(jobs);assert.equal(sql.prepare('SELECT notification_status FROM quote_requests').get().notification_status,'failed');});
test('database outage returns failure and no notifications',async t=>{const calls=await mock(t);const {env,ctx}=create();env.DB={prepare(){throw Error('offline')}};const r=await worker.fetch(request(),env,ctx);assert.equal(r.status,503);assert.equal(calls.length,0);});
test('staging redirects acknowledgement to controlled address',async t=>{const calls=await mock(t);const {env,ctx,jobs}=create();env.TEST_RECIPIENT='testing@example.com';await worker.fetch(request(),env,ctx);await Promise.all(jobs);assert.equal(calls[1].personalizations[0].to[0].email,'testing@example.com');});
