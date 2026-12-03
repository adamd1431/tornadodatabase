const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const dataModule = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const model = import(dataModule(read('ranked-list-types.js').replace("'./cyclones.js'", JSON.stringify(dataModule(read('cyclones.js'))))));

test('only complete decimal estimates participate; units, ranges and qualifiers stay text', async () => {
  const { numericRankEstimate: numeric } = await model;
  for (const value of ['', ' ', null, undefined, true, [], '250 MPH', '240-250', '>250', '~250', '1e3', '0xff', '1,000', 'Infinity', NaN, -1]) assert.equal(numeric(value), null, String(value));
  for (const [value, expected] of [[250, 250], [' 250.75 ', 250.75], ['0', 0], ['.5', .5], ['250.', 250]]) assert.equal(numeric(value), expected);
});

test('numeric estimates descend at full precision; ties and ignored slots remain stable without mutation', async () => {
  const { sortNumericRankEstimates: sort } = await model;
  const rows = [{id:'low',estimate:'200'}, {id:'text',estimate:'>250'}, {id:'high',estimate:'250.2'}, {id:'empty'}, {id:'tie',estimate:'250.2'}, {id:'near',estimate:'250.1'}];
  const original = JSON.stringify(rows);
  assert.deepEqual(sort(rows).map(row => row.id), ['high','text','tie','empty','near','low']);
  assert.equal(JSON.stringify(rows), original);
});

test('official tornado sorting retains membership, gaps and nonnumeric estimates', async () => {
  const { rankTornadoEstimates: rank } = await model;
  const rows = [{id:'a',opinion_rank:1,wind_estimate:200},{id:'text',opinion_rank:2,wind_estimate:'200+'},{id:'b',opinion_rank:5,wind_estimate:250},{id:'outside',opinion_rank:null,wind_estimate:400}];
  const ranked = rank(rows);
  assert.deepEqual(ranked.map(row => [row.id,row.opinion_rank]), [['a',5],['text',2],['b',1],['outside',null]]);
  assert.equal(rows[0].opinion_rank, 1);
  assert.equal(rank(rows, row => row.id === 'a' ? 'Unknown' : row.wind_estimate)[0].opinion_rank, 1);
});

test('cyclone estimate selection depends on the list author, not its name or viewer', async () => {
  const m = await model, calls = [];
  const lists = [{id:'a',owner_id:'owner',list_type:'cyclones'}, {id:'b',owner_id:'owner',list_type:'cyclones'}, {id:'c',owner_id:'member',owner_name:'Owner',list_type:'cyclones'}, {id:'t',owner_id:'owner'}];
  const resolved = await m.resolveRankedListOwners({rpc: async (name, args) => { calls.push([name,args.check_user_id]); return {data: args.check_user_id === 'owner'}; }}, lists);
  assert.deepEqual(calls, [['utwx_is_owner','owner'], ['utwx_is_owner','member']]);
  assert.deepEqual(resolved.map(m.rankedListUsesOwnerEstimates), [true,true,false,false]);
  assert.equal(lists[0]._usesOwnerEstimates, undefined);
  await assert.rejects(() => m.resolveRankedListOwners({rpc: async () => ({error:new Error('network failed')})}, lists), /network failed/);
});

test('owner cyclone lists sort by owner wind and display/export owner wind and pressure without official fallbacks', async () => {
  const m = await model, ownerList = {list_type:'cyclones',_usesOwnerEstimates:true};
  const catalog = [{id:'a',name:'A',year:2000,peak_winds_mph:300,lowest_pressure_mb:850,peak_winds_kts_text:'260',owner_estimated_winds_mph:180,owner_estimated_pressure_mb:940},
    {id:'b',name:'B',year:2001,peak_winds_mph:100,lowest_pressure_mb:990,owner_estimated_winds_mph:230,owner_estimated_pressure_mb:900},
    {id:'c',name:'C',year:2002,peak_winds_mph:280,lowest_pressure_mb:870,owner_estimated_winds_mph:250,owner_estimated_winds_mph_text:'>250',owner_estimated_pressure_mb_text:'890–900'}];
  const entries = [{id:'a',estimate:'300'},{id:'c',estimate:'400'},{id:'b',estimate:'100'}];
  assert.deepEqual(m.rankListEntries(entries,catalog,ownerList).map(row => row.id), ['b','c','a']);
  const exported = m.rankedGeneratorRecord(catalog[0],ownerList);
  assert.equal(exported.peak_winds_mph,180); assert.equal(exported.lowest_pressure_mb,940); assert.equal(exported.peak_winds_kts_text,null); assert.equal(exported.intensity,'Category 5');
  assert.equal(m.rankedListExportEstimate(entries[0],catalog[0],ownerList),'180 MPH · 940 mb');
  assert.equal(m.rankedListRecord(catalog[2],ownerList).peak_winds_mph,null);
  assert.equal(m.rankedListRecord(catalog[2],ownerList).lowest_pressure_mb_text,'890–900');
  const missing = m.rankedGeneratorRecord({id:'missing',year:2000,peak_winds_mph:300,lowest_pressure_mb:850},ownerList);
  assert.equal(missing.peak_winds_mph,null); assert.equal(missing.lowest_pressure_mb,null); assert.equal(missing.intensity,'Unrated');
  assert.equal(m.rankedListExportEstimate({},missing,ownerList),'');
  const memberList = {list_type:'cyclones'};
  assert.equal(m.rankedGeneratorRecord(catalog[0],memberList).peak_winds_mph,300);
  assert.deepEqual(m.rankListEntries(entries,catalog,memberList).map(row => row.id), ['c','a','b']);
});

test('reordering generator estimates moves all photo/text choices and the selected preview with the event', async () => {
  const m = await model, source = read('generator.html');
  const start = source.indexOf('async function applyTop100EstimateOrder('), end = source.indexOf('\nfunction resetTop100Estimate(',start);
  const names = ['top100NameChoices','top100DateChoices','top100RatingChoices','top100EstimateChoices','top100ImageChoices','top100SecondImageChoices','top30ThirdImageChoices','top30FourthImageChoices','top30ExplanationChoices'];
  const context = {clearTimeout(){},top100EstimateOrderTimer:null,document:{activeElement:null},top100RankingTools:Promise.resolve(m),top100ListContext:{},top30PreviewRank:1,top100AllTornadoes:[{id:'a'},{id:'b'}],top100RankMap:new Map([[1,{id:'a'}],[2,{id:'b'}]]),getTop100EditedEstimate:rank => rank === 1 ? '200' : '250',renderTop100Editor(){},queueTop100Preview(){},recordGeneratorHistory(){}};
  names.forEach(name => { context[name] = new Map([[1,name+'-a'],[2,name+'-b']]); });
  const c = vm.createContext(context); vm.runInContext(source.slice(start,end),c);
  assert.equal(await vm.runInContext('applyTop100EstimateOrder(true)',c),true);
  assert.equal(context.top100RankMap.get(1).id,'b'); assert.equal(context.top100RankMap.get(2).id,'a'); assert.equal(context.top30PreviewRank,2);
  names.forEach(name => assert.equal(context[name].get(2),name+'-a'));
  context.getTop100EditedEstimate = (rank,row) => row.id === 'a' ? '200' : '250';
  assert.equal(await vm.runInContext('applyTop100EstimateOrder()',c),false);
});

test('every modified HTML script still parses', () => {
  for (const name of ['user-lists.html','strongest100.html','generator.html']) {
    const scripts = [...read(name).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    for (const [, attributes, source] of scripts) {
      if (/\bsrc=/.test(attributes)) continue;
      new vm.Script(source.replace(/^import .*?;\r?\n/gm,''), {filename:name});
    }
  }
});
