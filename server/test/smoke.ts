// Starts the API on an isolated schema and exercises the core flow. Run: npm test
import { setupTestDb } from './helpers';
(async()=>{
const T=await setupTestDb('test_smoke');const {app}=await import('../src/app');const srv=app.listen(0);const base=`http://localhost:${(srv.address() as any).port}`;let ck='';const H:any={};
const call=async(m:string,p:string,b?:any)=>{const r=await fetch(base+p,{method:m,headers:{'Content-Type':'application/json',cookie:ck,...(H.bid?{'x-business-id':String(H.bid)}:{})},body:b&&JSON.stringify(b)});const s=r.headers.get('set-cookie');if(s)ck=s.split(';')[0];return{s:r.status,j:await r.json().catch(()=>({}))}};
const ok=(c:any,m:string)=>{if(!c){console.error('FAIL',m);process.exit(1)}console.log('ok  ',m)};

 ok((await call('GET','/api/analytics')).s===401,'analytics requires sign-in');
 ok((await call('POST','/api/auth/register',{email:'a@b.co',password:'short'})).s===400,'weak password rejected');
 ok((await call('POST','/api/auth/register',{email:'a@b.co',password:'longenough1'})).s===200,'register');
 ok((await call('POST','/api/business',{name:'Adunni Couture',category:'Fashion',city:'Lagos',whatsapp:'+234 801 234 5678'})).j.id>0,'create business');
 await call('POST','/api/business/products',{name:'Ankara dress',price:'₦25,000'});
 const ad=await call('POST','/api/ads',{headline:'Detty December outfits',category:'Fashion',city:'Lagos',budget:5000});ok(ad.j.id>0,'create ad');
 const feed=await call('GET','/api/ads/feed?category=Fashion&city=Lagos');ok(feed.j.length===1,'ad appears in feed');
 await call('POST','/api/events',{adId:ad.j.id,type:'click'});const wa=await call('GET','/api/whatsapp/1?adId='+ad.j.id);ok(wa.j.url.startsWith('https://wa.me/2348012345678'),'whatsapp link');
 const an=(await call('GET','/api/analytics')).j.ads[0];ok(an.impressions===1&&an.clicks===1&&an.enquiries===1,'analytics counts');
 ok((await call('POST','/api/favourites/1')).s===200&&(await call('GET','/api/favourites')).j.length===1,'favourites');
 ok((await call('GET','/api/businesses?q=ankara')).j.length===1,'search by product');
 const ig=await call('GET','/api/integrations');ok(ig.j.length===7&&ig.j.every(x=>!x.connected),'7 integrations listed');
 ok((await call('GET','/auth/youtube/start')).s===400,'OAuth refuses when credentials missing');
 ok((await call('GET','/api/marketing/meta/insights?account=123')).s===400,'marketing requires connection');
 ok((await call('GET','/api/integrations/facebook/pages')).s===400,'facebook pages require connection');
 ok((await call('GET','/api/marketing/meta/accounts')).s===400&&(await call('GET','/api/marketing/google/accounts')).s===400,'ad account pickers require connection');
 ok((await call('POST','/api/marketing/meta/launch',{account:'1',pageId:'p',name:'x',link:'http://x',dailyBudget:5})).s===400,'meta launch rejects non-https link');
 ok((await call('GET','/healthz')).s===200,'health check');
 const b2=(await call('POST','/api/business',{name:'Second Shop',category:'Food',city:'Abuja'})).j;ok(b2.id>1,'a second business can be created');
 ok((await call('GET','/api/me')).j.businesses.length===2,'both businesses are listed');
 H.bid=b2.id;ok((await call('GET','/api/analytics')).j.ads.length===0,'analytics are separate for each business');
 const dr=await call('POST','/api/ads',{headline:'',category:'Food',city:'Abuja',status:'draft'});ok(dr.j.id>0,'an ad can be saved as a draft with no headline');
 ok((await call('GET','/api/ads/feed?category=Food&city=Abuja')).j.length===0,'drafts are not shown to visitors');
 ok((await call('PATCH','/api/ads/'+dr.j.id,{status:'active'})).s===400,'a draft without a headline cannot be published');
 ok((await call('PATCH','/api/ads/'+dr.j.id,{headline:'Opening soon',status:'active'})).s===200&&(await call('GET','/api/ads/feed?category=Food&city=Abuja')).j.length===1,'a completed draft publishes and appears');
 ok((await call('DELETE','/api/business/'+b2.id)).s===200&&(await call('GET','/api/me')).j.businesses.length===1,'a business can be deleted');H.bid=0;
 ok((await call('DELETE','/api/account')).s===200&&(await call('GET','/api/me')).j.user===null,'account deletion removes the user');
 ok((await call('POST','/api/demo')).j.loaded===5&&(await call('GET','/api/businesses')).j.length===5,'5 demo businesses load');
 ok((await call('GET','/api/ads/feed')).j.length===5&&(await call('GET','/api/stats')).j.demo===5,'demo ads and stats');
 await call('DELETE','/api/demo');ok((await call('GET','/api/businesses')).j.length===0&&(await call('GET','/api/stats')).j.demo===0,'demo data removes cleanly');
  ok((await call('POST','/api/business',{name:'x',category:'Fashion',city:'x',logo:'data:image/png;base64,'+'A'.repeat(3e6)})).s===413,'oversized upload returns a friendly JSON error');
 console.log('All checks passed');await T.done();srv.close();process.exit(0)})();
