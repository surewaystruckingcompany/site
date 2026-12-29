'use strict';
(async () => {
  // Preserve old links to the original homepage sections.
  if(location.pathname==='/' && ['#quote','#services','#contact','#service-areas'].includes(location.hash)){
    const destination = {'#quote':'/contact.html#quote','#services':'/services.html','#contact':'/contact.html','#service-areas':'/about.html'}[location.hash];
    location.replace(destination); return;
  }
  const form=document.getElementById('quote-form'), status=document.getElementById('quote-status');
  const btn=form?.querySelector('button[type=submit]');
  const say=(message,state='')=>{if(status){status.textContent=message;status.dataset.state=state}};
  let config={quotesEnabled:false}, analyticsLoaded=false, widget=null, requestId=null;
  try { const r=await fetch('/site-config.json',{cache:'no-store'}); if(r.ok) config=await r.json(); } catch {}
  const cookie=document.getElementById('analytics-consent');
  const validGA=typeof config.ga4==='string' && /^G-[A-Z0-9]+$/.test(config.ga4);
  const pref=()=>{try{return localStorage.getItem('stc-analytics')}catch{return null}};
  let allowed=pref()==='allow';
  if(validGA && navigator.globalPrivacyControl===true) allowed=false;
  function analytics(){
    if(!validGA || !allowed || analyticsLoaded)return;
    analyticsLoaded=true;
    window.dataLayer=window.dataLayer||[];
    window.gtag=function(){window.dataLayer.push(arguments)};
    gtag('js',new Date());
    gtag('config',config.ga4,{allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname,page_referrer:document.referrer?new URL(document.referrer).origin:''});
    const script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(config.ga4);document.head.append(script);
  }
  function event(n,params){if(allowed && analyticsLoaded)window.gtag?.('event',n,params)}
  if(validGA && pref()===null && navigator.globalPrivacyControl!==true)cookie.hidden=false;
  analytics();
  document.getElementById('privacy-settings')?.addEventListener('click',()=>{if(validGA && navigator.globalPrivacyControl!==true)cookie.hidden=false;else alert('Optional analytics is not active for this browser.');});
  for(const [id,value] of [['analytics-accept','allow'],['analytics-decline','decline']]){
    document.getElementById(id)?.addEventListener('click',()=>{
      try{localStorage.setItem('stc-analytics',value)}catch{}
      allowed=value==='allow';
      if(!allowed&&analyticsLoaded){window['ga-disable-'+config.ga4]=true;location.reload();return;}
      cookie.hidden=true;analytics();
    });
  }
  document.addEventListener('click',e=>{const a=e.target.closest?.('a[href^="tel:"]');if(a)event('phone_click',{contact_method:'phone'});});
  if(!form)return;
  const pickup=form.elements.namedItem('pickup_date'), delivery=form.elements.namedItem('delivery_date');
  function dateLimits(){
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
    const today=parts.year+'-'+parts.month+'-'+parts.day;
    pickup.min=today;
    delivery.min=pickup.value>=today?pickup.value:today;
  }
  pickup.addEventListener('change',dateLimits);
  form.addEventListener('focusin',dateLimits);
  dateLimits();
  const off='Online quote intake is currently unavailable. Please call (866) 691-0147 or email sales@surewaystruckingcompany.com.';
  if(!config.quotesEnabled||!config.turnstileSiteKey){say(off,'error');return;}
  requestId=crypto.randomUUID();
  const turnstileScript=document.createElement('script');
  turnstileScript.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  turnstileScript.async=true;
  turnstileScript.onerror=()=>say(off,'error');
  turnstileScript.onload=()=>{
    widget=window.turnstile.render('#turnstile',{sitekey:config.turnstileSiteKey,action:'quote',
      callback:()=>{btn.disabled=false;if(!status.dataset.state)say('Ready to submit.');},
      'expired-callback':()=>{btn.disabled=true;if(status.dataset.state!=='success')say('Verification expired. Please complete it again.','error');},
      'error-callback':()=>{btn.disabled=true;if(status.dataset.state!=='success')say('Verification could not complete. Please retry or call us.','error');}
    });
  };
  document.head.append(turnstileScript);
  let busy=false;
  form.addEventListener('submit',async e=>{
    e.preventDefault();dateLimits();if(busy||!form.reportValidity())return;
    const data=new FormData(form);data.set('request_id',requestId);
    if(!data.get('cf-turnstile-response')){say('Please complete the security check.','error');return;}
    busy=true;btn.disabled=true;say('Submitting your shipment enquiry…');
    try{const r=await fetch('/quote',{method:'POST',body:data,headers:{Accept:'application/json'}});
      if(!(r.headers.get('content-type')||'').includes('application/json'))throw Error('The quote service did not respond correctly.');
      const result=await r.json();
      if(!r.ok||result.success!==true||!result.reference)throw Error(result.message||'Quote could not be saved.');
      say('Your enquiry has been saved. Reference: '+result.reference+'. Our team will review it.','success');
      if(!result.duplicate)event('generate_lead',{method:'freight_quote'});
      form.reset();dateLimits();requestId=crypto.randomUUID();
    }catch(err){say((err instanceof Error?err.message:'Could not submit request')+' If urgent, call (866) 691-0147.','error');}
    finally{busy=false;btn.disabled=true;if(widget!==null)window.turnstile.reset(widget);}
  });
})();
