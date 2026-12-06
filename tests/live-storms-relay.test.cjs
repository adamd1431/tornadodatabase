const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const model=import('../live-storms-model.js'),api=import('../api/live-storms.js');
const fixture=name=>fs.readFileSync(path.join(__dirname,'fixtures/live-storms',name+'.txt'),'utf8'),now=new Date('2026-12-06T17:50:00Z');
test('NOAA relay discovery excludes old files, formation alerts and foreign links',async()=>{
 const m=await model,products=m.parseJtwcRelayIndex(fixture('noaa-relay-index'),now);
 assert.deepEqual(products.map(p=>p.url),[m.LIVE_SOURCES.jtwcRelay+'wtxs31.pgtw..txt']);
 assert.equal(m.parseJtwcRelayIndex(fixture('noaa-relay-index'),new Date('2026-12-10')).length,0);
 assert.equal(m.parseJtwcRelayIndex(fixture('noaa-relay-index').replace('href="wtxs31.pgtw..txt"','href="https://evil.test/wtxs31.pgtw..txt"'),now).length,0);
 assert.throws(()=>m.parseJtwcRelayIndex('<html>Service unavailable</html>',now));
});
test('relayed warning retains published values and the Southern Hemisphere season year',async()=>{
 const m=await model,p=m.parseJtwcRelayIndex(fixture('noaa-relay-index'),now)[0],s=m.parseJtwcRelayWarning(fixture('bertrand-relay'),p);
 assert.equal(s.id,'SH052027');assert.equal(s.name,'BERTRAND');assert.equal(s.windKt,90);assert.equal(s.pressureMb,null);assert.equal(s.validAt,'2026-12-06T06:00:00.000Z');assert.equal(s.sourceUrl,p.url);
 assert.equal(m.parseJtwcRelayWarning(fixture('bertrand-relay')+'\nTHIS IS THE FINAL WARNING ON THIS SYSTEM.',p),null);
 assert.throws(()=>m.parseJtwcRelayWarning(fixture('bertrand-relay'),{...p,url:p.url.replace('wtxs31','wtpn31')}));
});
test('formation alerts do not create missing-warning errors',async()=>{
 const m=await model,feed=fixture('jtwc')+'https://www.metoc.navy.mil/jtwc/products/wp9226web.txt';assert.equal(m.parseJtwcFeed(feed).products.some(p=>p.key==='wp9226'),false);
});
test('a Navy feed outage uses real NOAA-relayed JTWC warnings instead of an empty catalog',async()=>{
 const m=await model,{createLiveStormsHandler}=await api;
 const h=createLiveStormsHandler({now:()=>now,read:async url=>{const u=String(url);if(u===m.LIVE_SOURCES.nhc)return new Response('{"activeStorms":[]}');if(u===m.LIVE_SOURCES.imagery)return new Response('floater');if(u===m.LIVE_SOURCES.jtwcRelay)return new Response(fixture('noaa-relay-index'));if(u===m.LIVE_SOURCES.jtwcRelay+'wtxs31.pgtw..txt')return new Response(fixture('bertrand-relay'));throw Error('Navy source unavailable');}});
 const r=await h.fetch(new Request('https://site.test/api/live-storms')),data=await r.json();assert.equal(r.status,200);assert.equal(data.storms.length,1);assert.equal(data.storms[0].name,'BERTRAND');assert.equal(data.sources.find(s=>s.id==='jtwc').fallback,true);assert.equal(data.sources.find(s=>s.id==='jtwc').partial,false);
});
