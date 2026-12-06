const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const policy=import('../generator-access.js');
function client(role,user={id:'user-id',email:'member@example.com'}){
 let changed;
 return {auth:{getSession:async()=>({data:{session:user?{user}:null}}),getUser:async()=>({data:{user}}),onAuthStateChange(fn){changed=fn;return {data:{subscription:{unsubscribe(){}}}};}},rpc:async(name,args)=>{assert.equal(name,'utwx_is_admin');assert.equal(args.check_user_id,user.id);return {data:role==='admin'||role==='owner'};},change:(event,session)=>changed(event,session)};
}
test('only verified Admin and Owner roles can access generators',async()=>{
 const {verifyGeneratorAccess:verify}=await policy;
 for(const role of ['admin','owner'])assert.equal(await verify(client(role)),true);
 assert.equal(await verify(client('member')),false);assert.equal(await verify(client('member',null)),false);
 assert.equal(await verify(client('member',{id:'member',email:'member@example.com',user_metadata:{role:'admin'},role:'owner',is_admin:true})),false);
 const invalid=client('admin');invalid.auth.getUser=async()=>({error:Error('Invalid session')});assert.equal(await verify(invalid),false);
});
test('explicit role denial fails closed; compatibility fallback reads profiles, never session metadata',async()=>{
 const {verifyGeneratorAccess:verify}=await policy;
 assert.equal(await verify(client('member',{id:'owner',email:'lazerbuffalo1431@gmail.com'})),false);
 for(const role of ['member','admin','owner']){
  const c=client(role);c.rpc=async()=>({error:Error('RPC unavailable')});c.from=table=>{assert.equal(table,'profiles');return {select:()=>({eq:(column,id)=>{assert.equal(column,'id');assert.equal(id,'user-id');return {maybeSingle:async()=>({data:{role}})};}})};};
  assert.equal(await verify(c),role!=='member');
 }
 const failure=client('admin');failure.rpc=async()=>{throw Error('Offline');};assert.equal(await verify(failure),false);
});
test('sign-out immediately revokes access and cancels older role checks',async()=>{
 const {createGeneratorGate}=await policy,c=client('admin'),states=[];let finish;c.rpc=()=>new Promise(resolve=>{finish=resolve;});
 const gate=createGeneratorGate(c,s=>states.push(s)),pending=gate.refresh();while(!finish)await Promise.resolve();
 c.change('SIGNED_OUT',null);assert.equal(states.at(-1),'denied');finish({data:true});assert.equal(await pending,false);assert.equal(states.at(-1),'denied');gate.stop();
});
test('account changes verify the new role outside the Auth lock',async()=>{
 const {createGeneratorGate}=await policy,c=client('admin'),states=[],queue=[],gate=createGeneratorGate(c,s=>states.push(s),f=>queue.push(f));
 c.change('SIGNED_IN',{user:{id:'user-id'}});assert.equal(states.at(-1),'checking');await queue.shift()();assert.equal(states.at(-1),'allowed');gate.stop();
});
test('both direct generator pages and all desktop/mobile entry points fail closed',()=>{
 const read=f=>fs.readFileSync(require.resolve('../'+f),'utf8'),css=read('mobile.css');
 for(const file of ['generator.html','tropical-cyclone-generator.html']){assert.match(read(file),/<body[^>]*data-generator-tool>/);assert.match(read(file),/id="generator-access"/);}
 assert.match(read('generator.html'),/generatorInitialized \|\| document\.documentElement\.dataset\.generatorAccess !== 'allowed'/);
 assert.match(read('tropical-cyclone-generator.js'),/cycloneGeneratorInitialized\|\|document\.documentElement\.dataset\.generatorAccess!=='allowed'/);
 assert.match(css,/html:not\(\[data-generator-access="allowed"\]\).*a\[href\^="generator.html\?"\]/);
 assert.match(css,/#openGeneratorBtn,#sendGenerator/);assert.match(read('mobile.js'),/import\('\.\/generator-access.js\?v=admin-1'\)/);
});
