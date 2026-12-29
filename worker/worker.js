const HOST='surewaystruckingcompany.com';
const SALES='sales@surewaystruckingcompany.com';
const FROM='sales@surewaystruckingcompany.com';
const PHONE='(866) 691-0147';
const TYPES=new Set(['Dry Van','Reefer','Flatbed','Hotshot','LTL','Power Only','Port / Drayage','Other']);
const PAGES=new Set(['about','services','safety','contact','privacy','los-angeles-trucking','long-beach-port-trucking','dry-van-california','regional-freight-socal']);
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...headers,...extra}});
const fail=(message,status)=>json({success:false,message},status);
const isConfigured=(e,h)=>e.ENABLE_QUOTES==='true'&&!!(e.DB&&e.SENDGRID_API_KEY&&e.TURNSTILE_SECRET_KEY&&e.TURNSTILE_SITE_KEY)&&(e.ENVIRONMENT!=='production'||isProduction(h));
const isProduction=h=>h===HOST||h==='www.'+HOST;
const safeDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
// Business dates use Pacific time, independent of a visitor's or server's timezone.
const businessDate=()=>{
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
 return parts.year+'-'+parts.month+'-'+parts.day;
};
const emailOK=s=>/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s);
const uuid=s=>/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
const fields={name:100,company:120,email:254,phone:40,pickup:200,delivery:200,load_type:30,weight:7,pickup_date:10,delivery_date:10,notes:3000};
async function boundedForm(req){
 const type=req.headers.get('content-type')||'';
 if(!/^multipart\/form-data;|^application\/x-www-form-urlencoded/i.test(type))throw new Error('Unsupported form data.');
 const len=Number(req.headers.get('content-length')||0);if(len>24000)throw new Error('Request too large.');
 const reader=req.body?.getReader();if(!reader)throw new Error('Missing data.');
 const chunks=[];let n=0;
 while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>24000){await reader.cancel();throw new Error('Request too large.');}chunks.push(value)}
 const bytes=new Uint8Array(n);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength}
 return new Response(bytes,{headers:{'Content-Type':type}}).formData();
}
function parse(form){
 const d={};
 for(const [k,max] of Object.entries(fields)){
  const v=form.get(k);if(v!==null&&typeof v!=='string')throw Error('File uploads are not supported.');
  d[k]=(v||'').trim();
  if(d[k].length>max||(!['notes'].includes(k)&&/[\r\n\x00]/.test(d[k])))throw Error('Please check '+k.replaceAll('_',' ')+'.');
  if(!['company','notes'].includes(k)&&!d[k])throw Error('Please complete all required fields.');
 }
 if(!emailOK(d.email)||!/^\+?[\d().\-\s]{7,40}$/.test(d.phone)||!TYPES.has(d.load_type))throw Error('Check your email, phone and load type.');
 if(!/^\d+$/.test(d.weight)||Number(d.weight)<1||Number(d.weight)>1000000)throw Error('Enter a valid weight in pounds.');
 if(!safeDate(d.pickup_date)||!safeDate(d.delivery_date)||d.delivery_date<d.pickup_date)throw Error('Check the pickup and delivery dates.');
 if(d.pickup_date<businessDate())throw Error('Pickup date must be today or a future date.');
 const id=form.get('request_id'), token=form.get('cf-turnstile-response');
 if(typeof id!=='string'||!uuid(id))throw Error('Refresh the quote form and try again.');
 if(typeof token!=='string'||token.length>2048||!token)throw Error('Complete the security check.');
 return {d,id,token};
}
async function verify(token,request,env){
 const r=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)return false;
 const v=await r.json();return v.success===true&&v.hostname===new URL(request.url).hostname&&v.action==='quote';
}
async function send(env,to,subject,body,replyTo){
 try{
  const r=await fetch('https://api.sendgrid.com/v3/mail/send',{method:'POST',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+env.SENDGRID_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({personalizations:[{to:[{email:to}]}],from:{email:env.SENDGRID_FROM||FROM,name:'Sureways Trucking Company'},subject,content:[{type:'text/plain',value:body}],...(replyTo?{reply_to:{email:replyTo}}:{})})});
  return r.status===202?'accepted':'failed';
 }catch{return 'unknown';}
}
async function notify(env,d,ref){
 const internal=env.NOTIFY_TO||SALES;
 const body='New freight enquiry '+ref+'\n\n'+Object.entries(d).map(([k,v])=>k.replaceAll('_',' ')+': '+(v||'N/A')).join('\n');
 const salesState=await send(env,internal,'Sureways freight enquiry '+ref,body,d.email);
 // Staging can redirect customer acknowledgements to the company's test inbox.
 const customerState=await send(env,env.TEST_RECIPIENT||d.email,'Sureways quote enquiry received '+ref,'Hello '+d.name+',\n\nWe received your freight enquiry. Our team will review your details and contact you. This is not a confirmed booking or price.\n\nReference: '+ref+'\nToll-free: '+PHONE+'\nBusiness direct: (562) 647-0284\n'+SALES,SALES);
 try{await env.DB.prepare('UPDATE quote_requests SET notification_status=?, acknowledgement_status=? WHERE id=?').bind(salesState,customerState,ref).run()}catch{console.error('Quote notification state update failed');}
}
async function handleQuote(req,env,ctx){
 const hostname=new URL(req.url).hostname;
 if(req.method==='GET'||req.method==='HEAD'){
  const r=json({endpoint:'quote',submission_enabled:isConfigured(env,hostname),message:'POST a completed quote form to submit.'});
  return req.method==='HEAD'?new Response(null,{status:r.status,headers:r.headers}):r;
 }
 if(req.method!=='POST')return json({success:false,message:'Use POST.'},405,{Allow:'GET, HEAD, POST'});
 if(!isConfigured(env,hostname))return fail('Online quote intake is unavailable. Please call or email us.',503);
 const origin=req.headers.get('origin');
 if(origin!==new URL(req.url).origin)return fail('Request origin not permitted.',403);
 let parsed;
 try{parsed=parse(await boundedForm(req))}catch(e){return fail(e.message,400)}
 const {d,id,token}=parsed;
 try{if(!await verify(token,req,env))return fail('Security check failed. Please try again.',403)}catch{return fail('Security check unavailable. Please try again.',503)}
 try{
  const sql='INSERT INTO quote_requests (id,created_at,name,company,email,phone,pickup,delivery,load_type,weight,pickup_date,delivery_date,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING';
  const inserted=await env.DB.prepare(sql).bind(id,new Date().toISOString(),d.name,d.company,d.email,d.phone,d.pickup,d.delivery,d.load_type,Number(d.weight),d.pickup_date,d.delivery_date,d.notes).run();
  if(inserted.success===false)throw Error('save failed');
  const fresh=inserted.meta?.changes===1;
  if(fresh)ctx.waitUntil(notify(env,d,id));
  else {
    const previous=await env.DB.prepare('SELECT email FROM quote_requests WHERE id=?').bind(id).first();
    if(!previous||previous.email!==d.email)return fail('Reference conflict; reload the form.',409);
  }
  return json({success:true,reference:id,duplicate:!fresh,message:'Your enquiry has been saved.'},fresh?201:200);
 }catch{console.error('Quote storage operation failed');return fail('Your enquiry could not be saved. Please try again or call us.',503)}
}
function secure(response,preview){
 const r=new Response(response.body,response);
 r.headers.set('X-Content-Type-Options','nosniff');
 r.headers.set('Referrer-Policy','strict-origin-when-cross-origin');
 r.headers.set('X-Frame-Options','DENY');
 r.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 if(preview)r.headers.set('X-Robots-Tag','noindex, nofollow');
 return r;
}
export default {async fetch(req,env,ctx){
 const u=new URL(req.url), preview=!isProduction(u.hostname);
 if(u.hostname==='www.'+HOST && ['GET','HEAD'].includes(req.method)){u.hostname=HOST;return Response.redirect(u.toString(),308);}
 if(u.pathname==='/quote'||u.pathname==='/quote/')return secure(await handleQuote(req,env,ctx),preview);
 if(u.pathname==='/site-config.json'&&req.method==='GET')return secure(json({quotesEnabled:isConfigured(env,u.hostname),turnstileSiteKey:isConfigured(env,u.hostname)?env.TURNSTILE_SITE_KEY:'',ga4:preview?'':(env.GA4_MEASUREMENT_ID||'')}),preview);
 if(!['GET','HEAD'].includes(req.method))return secure(json({success:false,message:'Method not allowed.'},405,{Allow:'GET, HEAD'}),preview);
 if(preview&&u.pathname==='/robots.txt')return secure(new Response('User-agent: *\nDisallow: /\n',{headers:{'Content-Type':'text/plain'}}),true);
 let path=u.pathname;
 if(path==='/index.html'){u.pathname='/';return Response.redirect(u.toString(),308)}
 if(path.startsWith('/seo-pages/')){const target=path.slice(11);if(PAGES.has(target.replace(/\.html$/,''))){u.pathname='/'+target.replace(/\.html$/,'')+'.html';return Response.redirect(u.toString(),308)}}
 const bare=path.replace(/^\//,'').replace(/\/$/,'');
 if(PAGES.has(bare)){u.pathname='/'+bare+'.html';return Response.redirect(u.toString(),308)}
 if(path==='/')u.pathname='/index.html';
 if(!env.ASSETS)return secure(new Response('Website assets are not configured.',{status:503}),preview);
 const got=await env.ASSETS.fetch(new Request(u,req));
 if(got.status===404){const e=new URL('/404.html',u);const page=await env.ASSETS.fetch(new Request(e,{method:req.method}));return secure(new Response(page.body,{status:404,headers:page.headers}),preview)}
 return secure(got,preview);
}};
