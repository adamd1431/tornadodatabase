const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const policy=import('../owner-tools.js');
function clientFor(user,owner=false){
  let callback;
  return {auth:{getSession:async()=>({data:{session:user?{user}:null}}),getUser:async()=>({data:{user}}),onAuthStateChange(fn){callback=fn;return {data:{subscription:{unsubscribe(){}}}};}},
    rpc:async(name,args)=>{assert.equal(name,'utwx_is_owner');assert.equal(args.check_user_id,user.id);return {data:owner,error:null};},
    authChanged(event,session){callback(event,session);}};
}
test('anonymous, ordinary and admin accounts cannot see owner-preview tools',async()=>{
  const {verifyOwnerToolAccess}=await policy;
  for(const user of [null,{id:'member',email:'member@example.com'},{id:'admin',email:'admin@example.com',role:'admin',is_admin:true}]){
    assert.equal(await verifyOwnerToolAccess(clientFor(user)),false);
  }
});
test('the verified owner is allowed while an explicit RPC denial remains denied',async()=>{
  const {verifyOwnerToolAccess}=await policy;
  const user={id:'owner-id',email:'lazerbuffalo1431@gmail.com'};
  assert.equal(await verifyOwnerToolAccess(clientFor(user,true)),true);
  assert.equal(await verifyOwnerToolAccess(clientFor(user,false)),false);
});
test('session metadata cannot impersonate the owner and invalid Auth responses fail closed',async()=>{
  const {verifyOwnerToolAccess}=await policy;
  const client=clientFor({id:'real-member',email:'member@example.com'});
  client.auth.getSession=async()=>({data:{session:{user:{id:'owner-id',email:'lazerbuffalo1431@gmail.com'}}}});
  assert.equal(await verifyOwnerToolAccess(client),false);
  client.auth.getUser=async()=>({data:{user:{id:'owner-id',email:'lazerbuffalo1431@gmail.com'}},error:Error('Invalid token')});
  assert.equal(await verifyOwnerToolAccess(client),false);
});
test('only the Auth-verified owner can use the existing email fallback when the RPC is unavailable',async()=>{
  const {verifyOwnerToolAccess}=await policy;
  for(const [email,expected] of [[' LAZERBUFFALO1431@GMAIL.COM ',true],['admin@example.com',false]]){
    const client=clientFor({id:'verified-id',email});client.rpc=async()=>({error:Error('RPC unavailable')});
    assert.equal(await verifyOwnerToolAccess(client),expected);
    client.rpc=async()=>{throw Error('Network error');};assert.equal(await verifyOwnerToolAccess(client),expected);
  }
});
test('signing out immediately revokes access and an older owner check cannot reopen the tools',async()=>{
  const {createOwnerToolGate}=await policy;
  const client=clientFor({id:'owner-id',email:'lazerbuffalo1431@gmail.com'},true),states=[];
  let finish;client.rpc=()=>new Promise(resolve=>{finish=resolve;});
  const gate=createOwnerToolGate(client,state=>states.push(state));const pending=gate.refresh();
  while(!finish)await Promise.resolve();
  client.authChanged('SIGNED_OUT',null);assert.equal(states.at(-1),'denied');
  finish({data:true,error:null});await pending;assert.equal(states.at(-1),'denied');gate.stop();
});
test('account changes recheck ownership outside the Auth callback',async()=>{
  const {createOwnerToolGate}=await policy;
  const client=clientFor({id:'member',email:'member@example.com'}),states=[],queue=[];
  const gate=createOwnerToolGate(client,state=>states.push(state),fn=>queue.push(fn));
  client.authChanged('SIGNED_IN',{user:{id:'member'}});assert.equal(states.at(-1),'checking');assert.equal(queue.length,1);
  await queue.shift()();assert.equal(states.at(-1),'denied');gate.stop();
});
test('both direct pages wait for owner access and desktop/mobile links are hidden before Auth resolves',()=>{
  const css=fs.readFileSync(require.resolve('../mobile.css'),'utf8'),mobile=fs.readFileSync(require.resolve('../mobile.js'),'utf8');
  assert.match(css,/html:not\(\[data-owner-tools-access="allowed"\]\)[^\n]*a\[href="formula.html"\]/);
  assert.match(css,/html:not\(\[data-owner-tools-access="allowed"\]\)[^\n]*a\[href="calculator.html"\]/);
  assert.match(mobile,/import\('\.\/owner-tools.js\?v=owner-preview-1'\)/);
  assert.ok(!css.split('\n').slice(0,9).join('\n').includes('tropical-cyclone-estimator'));
  for(const [file,name,action] of [['formula.html','initializeOwnerFormula','calculateFormula'],['calculator.html','initializeOwnerTransport','init']]){
    const html=fs.readFileSync(require.resolve('../'+file),'utf8');assert.match(html,/<body[^>]*data-owner-tool>/);assert.match(html,/id="owner-tool-access"/);
    const start=html.indexOf('function '+name+'('),end=html.indexOf('\n}',start)+2;let calls=0;
    const sandbox={document:{documentElement:{dataset:{ownerToolsAccess:'denied'}}},[action]:()=>calls++};
    vm.createContext(sandbox);vm.runInContext(`let ${name==='initializeOwnerFormula'?'ownerFormulaInitialized':'ownerTransportInitialized'}=false;`+html.slice(start,end),sandbox);
    vm.runInContext(`${name}()`,sandbox);assert.equal(calls,0);
    sandbox.document.documentElement.dataset.ownerToolsAccess='allowed';vm.runInContext(`${name}();${name}()`,sandbox);assert.equal(calls,1);
  }
});
