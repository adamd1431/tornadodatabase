const {test}=require('node:test'),assert=require('node:assert/strict');
const Orbit=require('../circle-orbit.js');
test('center and all surrounding circles fit without touching for every supported count and center size',()=>{
 for(const outerCount of [4,5,6,7,8])for(const centerSize of [360,454,500]){
  const {circles,width,height}=Orbit.layout({outerCount,centerSize});
  assert.equal(circles.length,outerCount+1);assert.equal(circles[0].cx,width/2);assert.equal(circles[0].cy,height/2);
  assert.ok(circles[0].width>circles[1].width);assert.equal(circles[1].cx,width/2);assert.ok(circles[1].cy<height/2);
  for(const [i,a]of circles.entries()){
   assert.ok(a.x>0&&a.y>0&&a.x+a.width<width&&a.y+a.height<height);
   for(const b of circles.slice(i+1))assert.ok(Math.hypot(a.cx-b.cx,a.cy-b.cy)>a.radius+b.radius);
  }
 }
});
test('question thumbnail has eight outer photos, an automatic silhouette center and the exact title',()=>{
 const images=Array.from({length:9},(_,i)=>({id:i,naturalWidth:1200,naturalHeight:900})),photos=[],texts=[];
 const ctx={save(){},restore(){},fillRect(){},beginPath(){},arc(){},clip(){},stroke(){},translate(){},scale(){},moveTo(){},bezierCurveTo(){},closePath(){},fill(){},ellipse(){},strokeText(){},createRadialGradient(){return {addColorStop(){}};},measureText(text){return {width:text.length*40};},fillText(text){texts.push(text);},drawImage(image){photos.push(image);}};
 const grid=Orbit.render(ctx,{mystery:true,items:images.map(img=>({img}))});
 assert.equal(grid.circles.length,9);assert.equal(grid.width,1600);assert.equal(grid.height,900);
 assert.ok(grid.circles.every(c=>c.x>grid.titleBox.x+grid.titleBox.width&&c.y>0&&c.y+c.height<grid.height&&c.x+c.width<grid.width));
 assert.deepEqual(photos.slice(-8),images.slice(1));assert.ok(!photos.includes(images[0]));assert.equal(photos[0],images[1]);assert.ok(texts.includes('?'));
 assert.equal(texts.filter(text=>text!=='?').join(' '),Orbit.DEFAULT_TITLE.toUpperCase());
 for(const [i,a]of grid.circles.entries())for(const b of grid.circles.slice(i+1))assert.ok(Math.hypot(a.cx-b.cx,a.cy-b.cy)>a.radius+b.radius);
});
test('render clips each exact chosen photo to a real circle and preserves aspect ratios',()=>{
 const images=Array.from({length:9},(_,i)=>({naturalWidth:i%2?800:1600,naturalHeight:i%2?1200:900}));
 const calls=[],ctx={save(){},restore(){},fillRect(){},beginPath(){},arc(...args){calls.push({arc:args});},clip(){},stroke(){},fillText(){},drawImage(image,x,y,width,height){calls.push({image,width,height});}};
 Orbit.render(ctx,{items:images.map(img=>({img})),borderWidth:0});
 assert.equal(calls.filter(c=>c.arc).length,9);
 assert.deepEqual(calls.filter(c=>c.image).map(c=>c.image),images);
 for(const c of calls.filter(c=>c.image))assert.ok(Math.abs(c.width/c.height-c.image.naturalWidth/c.image.naturalHeight)<1e-10);
});
test('TikTok cover leaves room above and below the eight-photo ring without overlapping its title',()=>{
 for(const centerSize of [360,454,500]){
  const grid=Orbit.layout({mystery:true,format:'tiktok',centerSize});
  assert.deepEqual(Orbit.dimensions({mystery:true,format:'tiktok'}),{width:1080,height:1920});
  assert.equal(grid.circles.length,9);
  for(const [i,a]of grid.circles.entries()){
   assert.ok(a.x>60&&a.x+a.width<980&&a.y>grid.titleBox.y+grid.titleBox.height&&a.y+a.height<1680);
   for(const b of grid.circles.slice(i+1))assert.ok(Math.hypot(a.cx-b.cx,a.cy-b.cy)>a.radius+b.radius);
  }
 }
});
test('custom outer diameters fit all formats without circle collisions or clipping',()=>{
 for(const format of [{},{mystery:true,format:'youtube'},{mystery:true,format:'tiktok'}])
 for(const outerCount of [4,5,6,7,8])for(const centerSize of [360,454,500])for(const outerSize of [100,226,270]){
  const grid=Orbit.layout({...format,outerCount,centerSize,outerSize}),scale=format.format==='tiktok'?.9:format.mystery?.8:1;
  assert.equal(grid.circles[1].width,outerSize*scale);
  for(const [i,a]of grid.circles.entries()){
   assert.ok(a.x>0&&a.y>0&&a.x+a.width<grid.width&&a.y+a.height<grid.height);
   if(grid.portrait)assert.ok(a.y>grid.titleBox.y+grid.titleBox.height);
   for(const b of grid.circles.slice(i+1))assert.ok(Math.hypot(a.cx-b.cx,a.cy-b.cy)>a.radius+b.radius);
  }
 }
});
