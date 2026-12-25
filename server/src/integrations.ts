// OAuth + API clients. Endpoints follow each platform's public docs; versions are env-configurable.
import crypto from 'node:crypto';
import { prisma } from './db';
import SECRET from './secret';
const KEY=crypto.createHash('sha256').update(process.env.TOKEN_KEY||SECRET).digest();
const enc=v=>{if(v==null)return null;const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',KEY,iv),d=Buffer.concat([c.update(String(v),'utf8'),c.final()]);return 'enc:'+Buffer.concat([iv,c.getAuthTag(),d]).toString('base64')};
const dec=v=>{if(!v||!v.startsWith('enc:'))return v;const b=Buffer.from(v.slice(4),'base64'),d=crypto.createDecipheriv('aes-256-gcm',KEY,b.subarray(0,12));d.setAuthTag(b.subarray(12,28));return Buffer.concat([d.update(b.subarray(28)),d.final()]).toString('utf8')};
const E=k=>process.env[k]||'';
const BASE=()=>E('BASE_URL')||'http://localhost:3000';
const GV=()=>E('GRAPH_VERSION')||'v26.0', ADSV=()=>E('GOOGLE_ADS_VERSION')||'v26';
const gk=()=>({id:E('GOOGLE_CLIENT_ID'),secret:E('GOOGLE_CLIENT_SECRET')});
const fk=()=>({id:E('FACEBOOK_APP_ID'),secret:E('FACEBOOK_APP_SECRET')});
const PROV={
 youtube:{label:'YouTube',feed:true,auth:'https://accounts.google.com/o/oauth2/v2/auth',token:'https://oauth2.googleapis.com/token',scope:'https://www.googleapis.com/auth/youtube.readonly',sep:' ',keys:gk,extra:{access_type:'offline',prompt:'consent'}},
 instagram:{label:'Instagram',feed:true,auth:'https://www.instagram.com/oauth/authorize',token:'https://api.instagram.com/oauth/access_token',scope:'instagram_business_basic',sep:',',keys:()=>({id:E('INSTAGRAM_APP_ID'),secret:E('INSTAGRAM_APP_SECRET')})},
 facebook:{label:'Facebook Pages',feed:true,get auth(){return `https://www.facebook.com/${GV()}/dialog/oauth`},get token(){return `https://graph.facebook.com/${GV()}/oauth/access_token`},scope:'pages_show_list,pages_read_engagement',sep:',',keys:fk,method:'GET'},
 tiktok:{label:'TikTok',feed:true,auth:'https://www.tiktok.com/v2/auth/authorize/',token:'https://open.tiktokapis.com/v2/oauth/token/',scope:'user.info.basic,video.list',sep:',',idParam:'client_key',get pkce(){return process.env.TIKTOK_USE_PKCE==='true'},keys:()=>({id:E('TIKTOK_CLIENT_KEY'),secret:E('TIKTOK_CLIENT_SECRET')})},
 pinterest:{label:'Pinterest',feed:true,auth:'https://www.pinterest.com/oauth/',token:'https://api.pinterest.com/v5/oauth/token',scope:'boards:read,pins:read,user_accounts:read',sep:',',basic:true,keys:()=>({id:E('PINTEREST_APP_ID'),secret:E('PINTEREST_APP_SECRET')})},
 metaads:{label:'Meta Marketing API',feed:false,get auth(){return `https://www.facebook.com/${GV()}/dialog/oauth`},get token(){return `https://graph.facebook.com/${GV()}/oauth/access_token`},scope:'ads_read,ads_management,business_management,pages_show_list',sep:',',keys:fk,method:'GET'},
 googleads:{label:'Google Ads API',feed:false,auth:'https://accounts.google.com/o/oauth2/v2/auth',token:'https://oauth2.googleapis.com/token',scope:'https://www.googleapis.com/auth/adwords',sep:' ',keys:gk,extra:{access_type:'offline',prompt:'consent'}}
};
// Google Ads also needs a developer token from Google, so it is not offered until one is set
const configured=(p:string)=>{const k=PROV[p].keys();if(p==='googleads'&&!E('GOOGLE_ADS_DEVELOPER_TOKEN'))return false;return !!(k.id&&k.secret)};
const redirect=p=>`${BASE()}/auth/${p}/callback`;
async function J(res){const t=await res.text();let j;try{j=JSON.parse(t)}catch{j={raw:t}}
 if(!res.ok){const e:any=new Error(`${res.status}: ${t.slice(0,300)}`);e.status=502;throw e}return j}
const sha=(v,enc)=>crypto.createHash('sha256').update(v).digest(enc);
function authUrl(p,state,verifier){const c=PROV[p],k=c.keys();
 const q=new URLSearchParams({[c.idParam||'client_id']:k.id,redirect_uri:redirect(p),response_type:'code',scope:c.scope.split(c.sep).join(c.sep),state,...(c.extra||{})});
 if(c.pkce){q.set('code_challenge',sha(verifier,'hex'));q.set('code_challenge_method','S256')} // TikTok expects hex-encoded SHA256
 return `${c.auth}?${q}`}
async function tokenCall(c,params){const k=c.keys(),body=new URLSearchParams(params),headers:any={'Content-Type':'application/x-www-form-urlencoded'};
 if(c.basic)headers.Authorization='Basic '+Buffer.from(k.id+':'+k.secret).toString('base64');
 else{body.set(c.idParam||'client_id',k.id);body.set('client_secret',k.secret)}
 if(c.method==='GET')return J(await fetch(c.token+'?'+body));
 return J(await fetch(c.token,{method:'POST',headers,body}))}
async function exchange(p,code,verifier){const c=PROV[p];
 const prm:any={grant_type:'authorization_code',code,redirect_uri:redirect(p)};if(verifier)prm.code_verifier=verifier;
 let t=await tokenCall(c,prm);
 if(p==='instagram'){const l=await J(await fetch(`https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${c.keys().secret}&access_token=${t.access_token}`));t={...t,access_token:l.access_token,expires_in:l.expires_in}}
 if(p==='facebook'||p==='metaads'){const l=await tokenCall(c,{grant_type:'fb_exchange_token',fb_exchange_token:t.access_token});t={...t,...l}}
 return t}
async function save(uid:number,bid:number,p:string,t:any){const at=enc(t.access_token)!,rt=enc(t.refresh_token),exp=t.expires_in?new Date(Date.now()+t.expires_in*1000):null,acc=String(t.user_id||t.open_id||'');
 const ex=await prisma.connection.findFirst({where:{businessId:bid,provider:p}});
 if(ex)await prisma.connection.update({where:{id:ex.id},data:{accessToken:at,...(rt?{refreshToken:rt}:{}),expiresAt:exp,accountId:acc}});
 else await prisma.connection.create({data:{userId:uid,businessId:bid,provider:p,accessToken:at,refreshToken:rt,expiresAt:exp,accountId:acc}})}
async function token(bid:number,p:string){const row=await prisma.connection.findFirst({where:{businessId:bid,provider:p}});
 if(!row){const e:any=new Error(`${PROV[p].label} is not connected`);e.status=400;throw e}
 const access=dec(row.accessToken)!,refresh=dec(row.refreshToken);
 if(row.expiresAt&&row.expiresAt.getTime()<Date.now()+60000){
  if(p==='instagram'){const l=await J(await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${access}`));
   await prisma.connection.update({where:{id:row.id},data:{accessToken:enc(l.access_token)!,expiresAt:new Date(Date.now()+l.expires_in*1000)}});return l.access_token}
  if(refresh){const t=await tokenCall(PROV[p],{grant_type:'refresh_token',refresh_token:refresh});await save(row.userId,bid,p,{...t,user_id:row.accountId});return t.access_token}
  const e:any=new Error(`${PROV[p].label} token expired; reconnect it`);e.status=401;throw e}
 return access}
const get=(u:string,h?:any)=>fetch(u,{headers:h}).then(J);
const fbPages=async t=>(await get(`https://graph.facebook.com/${GV()}/me/accounts?fields=id,name,access_token&limit=50&access_token=${t}`)).data||[];
const selPage=async(bid:number)=>{const c=await prisma.connection.findFirst({where:{businessId:bid,provider:'facebook'}});return (c?.meta as any)?.pageId as string|undefined};
const FEEDS={
 async youtube(t){const H={Authorization:'Bearer '+t};
  const ch=(await get('https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails,statistics&mine=true',H)).items?.[0];if(!ch)return {account:null,items:[]};
  const pl=await get(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,status&maxResults=25&playlistId=${ch.contentDetails.relatedPlaylists.uploads}`,H);
  const s=ch.statistics||{};
  return {account:{name:ch.snippet.title,url:'https://www.youtube.com/channel/'+ch.id,thumbnail:ch.snippet.thumbnails?.default?.url,subscribers:s.hiddenSubscriberCount?null:s.subscriberCount,videos:s.videoCount},
   items:(pl.items||[]).filter(i=>i.status?.privacyStatus==='public').slice(0,12).map(i=>({id:i.id,title:i.snippet.title,image:i.snippet.thumbnails?.medium?.url,url:'https://www.youtube.com/watch?v='+i.snippet.resourceId.videoId}))}},
 async instagram(t){const r=await get(`https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink&limit=12&access_token=${t}`);
  return {account:null,items:(r.data||[]).map(m=>({id:m.id,title:(m.caption||'').slice(0,100),image:m.thumbnail_url||m.media_url,url:m.permalink}))}},
 async facebook(t,bid){const pages=await fbPages(t),sel=await selPage(bid),pg=pages.find(p=>p.id===sel)||pages[0];if(!pg)return {account:null,items:[]};
  const r=await get(`https://graph.facebook.com/${GV()}/${pg.id}/published_posts?fields=id,message,full_picture,permalink_url&limit=12&access_token=${pg.access_token}`);
  return {account:{name:pg.name},items:(r.data||[]).map(p=>({id:p.id,title:(p.message||'').slice(0,100),image:p.full_picture,url:p.permalink_url}))}},
 async tiktok(t){const r=await J(await fetch('https://open.tiktokapis.com/v2/video/list/?fields=id,title,cover_image_url,share_url',{method:'POST',headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},body:JSON.stringify({max_count:12})}));
  return {account:null,items:(r.data?.videos||[]).map(v=>({id:v.id,title:v.title,image:v.cover_image_url,url:v.share_url}))}},
 async pinterest(t){const H={Authorization:'Bearer '+t};
  const [b,p]=await Promise.all([get('https://api.pinterest.com/v5/boards?page_size=8',H),get('https://api.pinterest.com/v5/pins?page_size=12',H)]);
  const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return {account:b.items?.[0]?.owner?.username?{name:b.items[0].owner.username}:null,
   collections:(b.items||[]).map(x=>({id:x.id,name:x.name,image:x.media?.image_cover_url,url:`https://www.pinterest.com/${x.owner?.username||''}/${slug(x.name)}/`})),
   items:(p.items||[]).map(x=>({id:x.id,title:x.title||x.description||'',image:x.media?.images?.['600x']?.url,url:'https://www.pinterest.com/pin/'+x.id}))}}
};
async function feed(bid,p){return FEEDS[p](await token(bid,p),bid)}
async function facebookPages(bid){const pages=await fbPages(await token(bid,'facebook')),s=await selPage(bid);
 return {pages:pages.map(p=>({id:p.id,name:p.name})),selected:pages.some(p=>p.id===s)?s:pages[0]?.id||null}}
async function setFacebookPage(bid,pageId){const{pages}=await facebookPages(bid);if(!pages.some(p=>p.id===pageId)){const e:any=new Error('That Page is not available to this account');e.status=400;throw e}
 await prisma.connection.updateMany({where:{businessId:bid,provider:'facebook'},data:{meta:{pageId}}})}
// ---- Meta Marketing API
const act=a=>'act_'+String(a).replace(/\D/g,'');
const FORM={'Content-Type':'application/x-www-form-urlencoded'};
const mpost=async(p,o)=>J(await fetch(`https://graph.facebook.com/${GV()}/${p}`,{method:'POST',headers:FORM,body:new URLSearchParams(o)}));
const mget=async(p,t)=>get(`https://graph.facebook.com/${GV()}/${p}${p.includes('?')?'&':'?'}access_token=${t}`);
const metaAccounts=async bid=>(await mget('me/adaccounts?fields=id,name,account_status,currency&limit=50',await token(bid,'metaads'))).data||[];
const metaPages=async bid=>((await mget('me/accounts?fields=id,name&limit=50',await token(bid,'metaads'))).data||[]);
const metaCampaigns=async(bid,a)=>mget(`${act(a)}/campaigns?fields=id,name,status,effective_status,objective&limit=50`,await token(bid,'metaads'));
const metaInsights=async(bid,a)=>mget(`${act(a)}/insights?level=campaign&date_preset=last_30d&fields=campaign_id,campaign_name,impressions,clicks,reach,spend`,await token(bid,'metaads'));
async function metaSetStatus(bid,id,status){const t=await token(bid,'metaads');return mpost(String(id).replace(/\D/g,''),{status,access_token:t})}
// Creates campaign, ad set, creative and ad. Everything is created PAUSED so nothing spends until the vendor activates it.
async function metaLaunch(bid,o){const t=await token(bid,'metaads'),a=act(o.account),done:any={};
 try{
  done.campaignId=(await mpost(`${a}/campaigns`,{name:o.name,objective:'OUTCOME_TRAFFIC',status:'PAUSED',special_ad_categories:'[]',access_token:t})).id;
  done.adSetId=(await mpost(`${a}/adsets`,{name:o.name+' ad set',campaign_id:done.campaignId,daily_budget:String(Math.round(o.dailyBudget*100)),billing_event:'IMPRESSIONS',optimization_goal:'LINK_CLICKS',bid_strategy:'LOWEST_COST_WITHOUT_CAP',destination_type:'WEBSITE',targeting:JSON.stringify({geo_locations:{countries:[o.country||'NG']}}),status:'PAUSED',access_token:t})).id;
  done.creativeId=(await mpost(`${a}/adcreatives`,{name:o.name+' creative',object_story_spec:JSON.stringify({page_id:o.pageId,link_data:{link:o.link,message:o.message,name:o.headline}}),access_token:t})).id;
  done.adId=(await mpost(`${a}/ads`,{name:o.name+' ad',adset_id:done.adSetId,creative:JSON.stringify({creative_id:done.creativeId}),status:'PAUSED',access_token:t})).id;
  return done}catch(e){e.message+=` (created before failure: ${JSON.stringify(done)})`;throw e}}
// ---- Google Ads API (REST)
async function gH(bid){return {Authorization:'Bearer '+await token(bid,'googleads'),'developer-token':E('GOOGLE_ADS_DEVELOPER_TOKEN'),'Content-Type':'application/json',...(E('GOOGLE_ADS_LOGIN_CUSTOMER_ID')?{'login-customer-id':E('GOOGLE_ADS_LOGIN_CUSTOMER_ID')}:{})}}
const cid=c=>String(c).replace(/\D/g,''),GB=()=>`https://googleads.googleapis.com/${ADSV()}`;
const gpost=async(bid,url,body)=>J(await fetch(url,{method:'POST',headers:await gH(bid),body:JSON.stringify(body)}));
const gsearch=(bid,c,query)=>gpost(bid,`${GB()}/customers/${cid(c)}/googleAds:search`,{query});
async function googleAccounts(bid){const r=await J(await fetch(`${GB()}/customers:listAccessibleCustomers`,{headers:await gH(bid)}));
 return Promise.all((r.resourceNames||[]).map(x=>x.split('/')[1]).map(async id=>{try{const n=(await gsearch(bid,id,'SELECT customer.descriptive_name FROM customer LIMIT 1')).results?.[0]?.customer?.descriptiveName;return {id,name:n||''}}catch{return {id,name:''}}}))}
const googleReport=(bid,c)=>gsearch(bid,c,'SELECT campaign.id, campaign.name, campaign.status, metrics.impressions, metrics.clicks, metrics.cost_micros FROM campaign WHERE segments.date DURING LAST_30_DAYS');
const googleSetStatus=(bid,c,id,status)=>gpost(bid,`${GB()}/customers/${cid(c)}/campaigns:mutate`,{operations:[{updateMask:'status',update:{resourceName:`customers/${cid(c)}/campaigns/${cid(id)}`,status}}]});
// Creates a budget and a PAUSED Search campaign.
async function googleCreateCampaign(bid,c,{name,dailyBudget}){const n=cid(c);
 const b=await gpost(bid,`${GB()}/customers/${n}/campaignBudgets:mutate`,{operations:[{create:{name:`${name} budget ${Date.now()}`,amountMicros:String(Math.round(dailyBudget*1e6)),deliveryMethod:'STANDARD',explicitlyShared:false}}]});
 return gpost(bid,`${GB()}/customers/${n}/campaigns:mutate`,{operations:[{create:{name,status:'PAUSED',advertisingChannelType:'SEARCH',campaignBudget:b.results[0].resourceName,manualCpc:{},networkSettings:{targetGoogleSearch:true,targetSearchNetwork:true},containsEuPoliticalAdvertising:'DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING'}}]})}
export {PROV,configured,authUrl,exchange,save,token,feed,facebookPages,setFacebookPage,enc,dec,
 metaAccounts,metaPages,metaCampaigns,metaInsights,metaSetStatus,metaLaunch,googleAccounts,googleReport,googleSetStatus,googleCreateCampaign};
