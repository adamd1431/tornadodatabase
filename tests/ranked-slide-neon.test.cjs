const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Neon=require('../ranked-slide-neon.js');
const html=fs.readFileSync(require.resolve('../generator.html'),'utf8');
function fn(name){const start=html.indexOf('function '+name+'('),next=html.slice(start+1).search(/\n(?:async )?function /);return html.slice(start,next<0?html.length:start+1+next);}
function canvas(width=1160,height=1160){
  const object={width,height};
  const ctx={canvas:object,font:'24px Arial',text:[],
    measureText(text){const size=Number(this.font.match(/([\d.]+)px/)?.[1])||24;return {width:text.length*size*.53,actualBoundingBoxAscent:size*.72,actualBoundingBoxDescent:/[03579]/.test(text)?size*.16:0};},
    fillText(text,x,y){this.text.push({text,x,y,font:this.font,color:this.fillStyle});},strokeText(){},
    createLinearGradient(){return {addColorStop(){}};},createRadialGradient(){return {addColorStop(){}};},
    createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},putImageData(){},drawImage(){},
    save(){},restore(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},bezierCurveTo(){},quadraticCurveTo(){},closePath(){},roundRect(){},arc(){},clip(){},fill(){},stroke(){},translate(){},rotate(){},scale(){}};
  object.getContext=()=>ctx;return object;
}
function renderer(){
  const cache=new Map(),photos=[];let paints=0;
  const options={fontSize:80,fontAt:size=>`italic 700 ${size}px Georgia`,roundPhotos:true,createCanvas:canvas,
    inset:{x:653,y:691,width:414,height:246},imageKeys:['main','inset'],
    drawImage(ctx,image,x,y,width,height){photos.push({image,x,y,width,height});},
    cache(ctx,key,w,h,paint){let layer=cache.get(key);if(!layer){paints++;layer=canvas(w,h);paint(layer.getContext('2d'));}cache.delete(key);cache.set(key,layer);while(cache.size>3)cache.delete(cache.keys().next().value);ctx.drawImage(layer,0,0);}};
  return {options,photos,paints:()=>paints};
}
const details={rank:30,title:'Stratton - Trenton - McCook - Culbertson, NE',rating:'EF4',ratingColor:'#ff738a',date:'June 15th, 1990',estimateLabel:'Estimate:',estimate:'210 MPH',images:[{img:{id:'main'}},{img:{id:'inset'}}]};

test('neon style is selectable, retains the previous default, and has its own export filename',()=>{
  let selected='neonSunset';
  const c=vm.createContext({document:{getElementById:()=>({value:selected})},TOP30_MAX_COUNT:30,isUserTop100ListMode:()=>false});
  for(const name of ['getTop30SelectedStyle','getTop30ExportBaseName'])vm.runInContext(fn(name),c);
  assert.equal(vm.runInContext('getTop30SelectedStyle()',c),'neonSunset');
  assert.equal(vm.runInContext('getTop30ExportBaseName(30)',c),'top30-neon-sunset');
  for(const style of ['normal','titlePhoto','legend','photoExplanation']){selected=style;assert.equal(vm.runInContext('getTop30SelectedStyle()',c),style);}
  assert.match(html,/<option value="titlePhoto" selected>Black title\/photo<\/option>/);
});

test('main and inset crop editor geometry equals the exported neon photo geometry',()=>{
  const c=vm.createContext({NeonSunset:Neon,TOP100_CANVAS_SIZE:1160,getTop100Style:()=>({fontSize:96}),getTop30SelectedStyle:()=> 'neonSunset',top100PickImageTarget:'primary'});
  for(const name of ['getTop30TitlePhotoFrameBox','getTop30SecondPhotoLayout','getTop30SecondPhotoContentBox','getTop100CropFrameKind'])vm.runInContext(fn(name),c);
  const photo=vm.runInContext('getTop30TitlePhotoFrameBox()',c);assert.deepEqual({...photo},Neon.neonSunsetLayout().photo);
  const inset=vm.runInContext('getTop30SecondPhotoLayout().content',c),crop=vm.runInContext('getTop30SecondPhotoContentBox()',c);
  assert.equal(inset.width,crop.width);assert.equal(inset.height,crop.height);
  assert.equal(vm.runInContext("getTop100CropFrameKind('primary')",c),'titlePhotoMain');
  assert.equal(vm.runInContext("getTop100CropFrameKind('second')",c),'titlePhotoSecond');
});

test('neon exports the chosen photos and metadata without losing long names or clipping rank descenders',()=>{
  for(const fontSize of [24,80,96])for(const rank of [1,2,10,30]){
    const r=renderer(),target=canvas();
    const result=Neon.drawNeonSunsetSlide(target,{...details,rank},{...r.options,fontSize});
    assert.deepEqual(r.photos.map(row=>row.image),details.images);
    assert.equal(result.header.overflow,false);
    assert.ok(result.header.rankTop>=55 && result.header.rankBottom<=211);
    assert.ok(result.header.pill.x+result.header.pill.width<=1084);
    assert.ok(result.footer.width<=1000);
    const text=target.getContext('2d').text.map(row=>row.text).join(' ');
    assert.match(text,/Stratton - Trenton/);assert.match(text,/EF4/);assert.match(text,/210 MPH/);
  }
});

test('missing metadata and a missing inset do not add empty rating or estimate labels',()=>{
  const r=renderer(),target=canvas();
  const result=Neon.drawNeonSunsetSlide(target,{rank:2,title:'Example tornado',images:[details.images[0]]},r.options);
  assert.equal(r.photos.length,1);assert.equal(result.footer,null);
  assert.ok(!target.getContext('2d').text.some(row=>/undefined|Estimate|MPH/.test(row.text)));
});

test('changing text and fonts reuses all static layers in the existing three-entry cache',()=>{
  const r=renderer();Neon.drawNeonSunsetSlide(canvas(),details,r.options);
  const count=r.paints();assert.equal(count,3);
  for(const fontSize of [24,80,96])Neon.drawNeonSunsetSlide(canvas(),{...details,title:'A different place',estimate:'226 MPH'},{...r.options,fontSize,fontAt:size=>`400 ${size}px Arial`});
  assert.equal(r.paints(),count);assert.equal(r.photos.length,2);
});
