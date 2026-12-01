const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Board = require('../favorites-board.js');

function recordingContext() {
  const calls = [];
  const ctx = { calls, font: '32px Arial', save() {}, restore() {}, beginPath() {}, clip() {},
    rect() {}, roundRect() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, setLineDash() {},
    measureText(text) { return { width: text.length * (Number(this.font.match(/(\d+)px/)?.[1]) || 32) * .52 }; },
    fillText(text,x,y) { calls.push({ type: 'text', text, x, y, font: this.font }); },
    drawImage(image,...frame) { calls.push({ type: 'image', image, frame }); }
  };
  return ctx;
}

test('the square export keeps nine separate photo and text areas inside the canvas', () => {
    const grid = Board.layout();
    assert.equal(grid.width,1800);
    assert.equal(grid.height,1800);
    assert.equal(grid.cards.length,9);
    grid.cards.forEach((card,index) => {
      assert.ok(card.x >= 0 && card.y >= 0);
      assert.ok(card.x + card.width <= grid.width && card.y + card.height <= grid.height);
      assert.ok(card.prompt.y + card.prompt.height < card.photo.y);
      assert.ok(card.photo.y + card.photo.height < card.caption.y);
      assert.ok(card.caption.y + card.caption.height < card.y + card.height);
      if (index % 3) assert.ok(card.x > grid.cards[index-1].x + card.width);
    });
});

test('the filled board uses the exact chosen images and editable answers, including the ninth slot', () => {
  const ctx = recordingContext();
  const images = Array.from({length:9}, (_,i) => ({ id:i, naturalWidth:1200, naturalHeight:900 }));
  Board.render(ctx, { items: images.map((img,i) => ({ img, prompt:`Category ${i}`, caption:`Answer ${i}` })) });
  assert.deepEqual(ctx.calls.filter(call=>call.type==='image').map(call=>call.image), images);
  for (let i=0;i<9;i++) assert.ok(ctx.calls.some(call=>call.text===`Answer ${i}`));
});

test('a blank template retains custom prompts and excludes all selected photos and answers', () => {
  const ctx = recordingContext();
  Board.render(ctx, { template:true, title:'My collection', items:[{ prompt:'Custom category', caption:'Private answer', img:{width:1,height:1} }] });
  assert.ok(ctx.calls.some(call=>call.text==='CUSTOM CATEGORY'));
  assert.ok(!ctx.calls.some(call=>call.text==='My collection'));
  assert.ok(!ctx.calls.some(call=>call.type==='image' || call.text==='Private answer'));
});

test('partial and empty boards export without inventing personal favorites', () => {
  const ctx = recordingContext();
  assert.doesNotThrow(()=>Board.render(ctx));
  assert.equal(ctx.calls.filter(call=>call.type==='image').length,0);
  assert.ok(ctx.calls.some(call=>call.text.includes('MY FAVORITE TORNADO')));
  assert.ok(!ctx.calls.some(call=>/Elie|Smithville|Nebraska/.test(call.text || '')));
});

test('favorites needs nine slots while the existing generator layouts keep their counts', () => {
  const html = fs.readFileSync(require.resolve('../generator.html'),'utf8');
  const source = html.match(/function getRequiredSlotCount\(\) \{[\s\S]*?\n\}/)[0];
  for (const [mode,expected] of [['favorites',9],['4',4],['compare',2],['1',1],['guide',1]]) {
    const sandbox={getLayoutMode:()=>mode};
    vm.runInNewContext(source + '\nresult=getRequiredSlotCount();',sandbox);
    assert.equal(sandbox.result,expected);
  }
});
