// Runs every platform client against a stubbed network and checks the requests it sends.
// This proves our logic, not the live platforms. Live behaviour needs real credentials.
import assert from 'node:assert';
import { setupTestDb } from './helpers';
process.env.GOOGLE_ADS_DEVELOPER_TOKEN='dev';
const calls:any[]=[];const R=(b:any)=>({ok:true,status:200,text:async()=>JSON.stringify(b)});
(globalThis as any).fetch=async(url:any,o:any={})=>{const u=String(url),path=u.split('?')[0];calls.push({u,path,o});
 if(path.endsWith('youtube/v3/channels'))return R({items:[{id:'UC1',snippet:{title:'Adunni TV',thumbnails:{default:{url:'t'}}},statistics:{subscriberCount:'120',videoCount:'8'},contentDetails:{relatedPlaylists:{uploads:'UU1'}}}]});
 if(path.endsWith('playlistItems'))return R({items:[{id:'i1',snippet:{title:'Lookbook',thumbnails:{medium:{url:'m'}},resourceId:{videoId:'v1'}},status:{privacyStatus:'public'}},{id:'i2',snippet:{title:'Secret',thumbnails:{},resourceId:{videoId:'v2'}},status:{privacyStatus:'private'}}]});
 if(path.endsWith('/v5/boards'))return R({items:[{id:'b1',name:'Wedding Looks!',owner:{username:'adunni'},media:{image_cover_url:'c'}}]});
 if(path.endsWith('/v5/pins'))return R({items:[{id:'p9',title:'Pin',media:{images:{'600x':{url:'pi'}}}}]});
 if(path.endsWith('/me/accounts'))return R({data:[{id:'p1',name:'Page One',access_token:'pt1'},{id:'p2',name:'Page Two',access_token:'pt2'}]});
 if(path.endsWith('/published_posts'))return R({data:[{id:'x',message:'hello',permalink_url:'u'}]});
 if(path.endsWith('/me/adaccounts'))return R({data:[{id:'act_1',name:'Ad One',currency:'NGN'}]});
 if(/\/act_123\/campaigns$/.test(path)&&o.method==='POST')return R({id:'c1'});
 if(/\/act_123\/adsets$/.test(path))return R({id:'s1'});if(/\/act_123\/adcreatives$/.test(path))return R({id:'cr1'});if(/\/act_123\/ads$/.test(path))return R({id:'a1'});
 if(path.endsWith('oauth2.googleapis.com/token'))return R({access_token:'newg',expires_in:3600});
 if(path.endsWith('listAccessibleCustomers'))return R({resourceNames:['customers/111']});
 if(path.endsWith('googleAds:search'))return R({results:[{customer:{descriptiveName:'Adunni Ads'}}]});
 if(path.endsWith('campaignBudgets:mutate'))return R({results:[{resourceName:'customers/111/campaignBudgets/9'}]});
 if(path.endsWith('campaigns:mutate'))return R({results:[{resourceName:'customers/111/campaigns/5'}]});
 return {ok:false,status:404,text:async()=>'unstubbed '+u}};
const ok=(m:string)=>console.log('ok  ',m);
(async()=>{
 const T=await setupTestDb('test_int');const db=T.prisma;const I=await import('../src/integrations');const u=await db.user.create({data:{email:'a@b.co',pass:'x'}});const U=u.id,B=(await db.business.create({data:{userId:U,name:'Test',category:'Fashion',city:'Lagos'}})).id,B2=(await db.business.create({data:{userId:U,name:'Other',category:'Food',city:'Abuja'}})).id;
 // encryption at rest
 await I.save(U,B,'youtube',{access_token:'plain-token',expires_in:5000});
 const raw=(await db.connection.findFirst({where:{provider:'youtube'}}))!.accessToken;
 assert(raw.startsWith('enc:')&&!raw.includes('plain-token'));assert.equal(await I.token(B,'youtube'),'plain-token');ok('tokens encrypted at rest and decrypt correctly');
 await I.save(U,B2,'youtube',{access_token:'second-token',expires_in:5000});assert.equal(await I.token(B2,'youtube'),'second-token');assert.equal(await I.token(B,'youtube'),'plain-token');ok('each business keeps its own connected accounts');
 // YouTube channel info
 let y=await I.feed(B,'youtube');assert.equal(y.account.name,'Adunni TV');assert.equal(y.account.subscribers,'120');assert.equal(y.items[0].url,'https://www.youtube.com/watch?v=v1');assert.equal(y.items.length,1);ok('YouTube returns channel info and videos');
 // Pinterest boards
 await I.save(U,B,'pinterest',{access_token:'pt',expires_in:5000});const pi=await I.feed(B,'pinterest');
 assert.equal(pi.collections[0].url,'https://www.pinterest.com/adunni/wedding-looks/');assert.equal(pi.items[0].id,'p9');ok('Pinterest returns boards (collections) and pins');
 // Facebook multi-page selection
 await I.save(U,B,'facebook',{access_token:'ft',expires_in:5000});
 let f=await I.facebookPages(1);assert.equal(f.pages.length,2);assert.equal(f.selected,'p1');
 await I.setFacebookPage(B,'p2');calls.length=0;await I.feed(B,'facebook');
 assert(calls.find(c=>c.path.endsWith('/p2/published_posts')&&c.u.includes('access_token=pt2')));ok('Facebook uses the selected Page and its Page token');
 await assert.rejects(()=>I.setFacebookPage(B,'nope'));ok('Facebook rejects a Page the account does not own');
 // Meta Marketing
 await I.save(U,B,'metaads',{access_token:'mt',expires_in:5000});
 assert.equal((await I.metaAccounts(1))[0].id,'act_1');calls.length=0;
 const m=await I.metaLaunch(B,{account:'123',pageId:'p1',name:'Test',link:'https://x.co',message:'m',headline:'h',dailyBudget:5,country:'NG'});
 assert.deepEqual(m,{campaignId:'c1',adSetId:'s1',creativeId:'cr1',adId:'a1'});
 const posts=calls.filter(c=>c.o.method==='POST');assert.equal(posts.length,4);
 const bodies=posts.map(c=>new URLSearchParams(String(c.o.body)));
 assert.equal(bodies[0].get('status'),'PAUSED');assert.equal(bodies[1].get('status'),'PAUSED');assert.equal(bodies[1].get('daily_budget'),'500');assert.equal(bodies[3].get('status'),'PAUSED');
 assert(posts[0].u.includes('/v26.0/'));ok('Meta launch creates campaign, ad set, creative and ad, all PAUSED, on v26.0');
 // Google Ads
 await I.save(U,B,'googleads',{access_token:'gt',refresh_token:'rt',expires_in:-10});calls.length=0;
 const ga=await I.googleAccounts(1);assert.equal(ga[0].name,'Adunni Ads');
 assert(calls.some(c=>c.path.endsWith('oauth2.googleapis.com/token')&&String(c.o.body).includes('refresh_token')));ok('Google token refresh runs when expired');
 calls.length=0;await I.googleCreateCampaign(B,'111-000',{name:'T',dailyBudget:5});
 const cb=JSON.parse(calls.find(c=>c.path.endsWith('campaigns:mutate')).o.body).operations[0].create;
 assert.equal(cb.status,'PAUSED');assert.equal(cb.campaignBudget,'customers/111/campaignBudgets/9');
 const bb=JSON.parse(calls.find(c=>c.path.endsWith('campaignBudgets:mutate')).o.body).operations[0].create;assert.equal(bb.amountMicros,'5000000');
 assert.equal(calls[0].o.headers['developer-token'],'dev');assert(calls[0].u.includes('/v26/'));ok('Google creates budget and PAUSED campaign with developer token on v26');
 // expired with no refresh token
 await I.save(U,B,'instagram',{access_token:'it',expires_in:-10});
 await I.save(U,B,'tiktok',{access_token:'tt',expires_in:-10});await assert.rejects(()=>I.token(B,'tiktok'),/reconnect/);ok('Expired token without refresh asks the vendor to reconnect');
 console.log('All integration checks passed');await T.done();process.exit(0)})().catch(e=>{console.error('FAIL',e);process.exit(1)});
