const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../ranked-list-copy.js'), 'utf8');
const model = import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

test('copies each current rank on its own line using the requested spelling and MPH format', async () => {
  const { formatRankedListText: format } = await model;
  assert.equal(format([{name:'"Tri State", MO - IL - IN',estimate:239},{name:'Smithville, MS',estimate:'226 MPH'},{name:'Rainsville, AL',estimate:'200.5'}]),
    '#1. "Tri State", MO - IL - IN: 239MPH\n#2. Smithville, MS: 226MPH\n#3. Rainsville, AL: 200.5MPH');
});

test('preserves explicit ranks and text estimates without inventing missing winds', async () => {
  const { formatRankedListText: format } = await model;
  assert.equal(format([{rank:4,name:'A\nB',estimate:'>240 MPH'},{rank:6,name:'Unknown wind',estimate:'Unknown'},{rank:7,name:'No estimate'}]),
    '#4. A B: >240MPH\n#6. Unknown wind: Unknown\n#7. No estimate');
  assert.equal(format([]),'');
});

test('the clipboard action copies the same plain text and offers manual copying if blocked', async () => {
  let copied, fallback;
  const c = vm.createContext({navigator:{clipboard:{writeText:async text=>{copied=text;}}},window:{prompt:(_label,text)=>{fallback=text;}}});
  vm.runInContext(source.replace(/export /g,''),c);
  assert.equal(await vm.runInContext("copyRankedList([{name:'A',estimate:'239'}])",c),true);
  assert.equal(copied,'#1. A: 239MPH');
  c.navigator.clipboard.writeText=async()=>{throw Error('blocked');};
  assert.equal(await vm.runInContext("copyRankedList([{name:'A',estimate:'239'}])",c),false);
  assert.equal(fallback,copied);
  fallback=undefined;
  assert.equal(await vm.runInContext('copyRankedList([])',c),false);
  assert.equal(fallback,undefined);
});
