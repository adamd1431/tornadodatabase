const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const model = import(pathToFileURL(path.join(__dirname, '../tropical-cyclone-graphic.js')).href);

function drawingContext() {
  const calls = [], stack = [];
  const ctx = {font:'16px Arial',textAlign:'left',filter:'none',
    save(){ stack.push({font:this.font,textAlign:this.textAlign,filter:this.filter}); }, restore(){ Object.assign(this,stack.pop()); },
    clearRect(){},fillRect(){},beginPath(){},roundRect(){},ellipse(){},clip(){},fill(){},stroke(){},moveTo(){},lineTo(){},
    createLinearGradient(){return {addColorStop(){}};},createRadialGradient(){return {addColorStop(){}};},
    measureText(value){const size=Number(this.font.match(/([\d.]+)px/)?.[1]||16);return {width:String(value).length*size*.52};},
    fillText(value,x,y){calls.push({value:String(value),x,y,font:this.font,width:this.measureText(value).width});},
    drawImage(image,x,y,width,height){calls.push({image,x,y,width,height});}
  };
  return {ctx,calls,stack};
}

test('comparison styles retain independent owner figures and sanitize their appearance controls',async()=>{
  const m=await model;
  for(const style of ['ocean-glass','atlas']) {
    const state=m.normalizeGraphic({style,officialWind:165,officialPressure:870,ownerWind:'',ownerPressure:null,backgroundColor:'invalid',ownerAccent:'javascript:',backgroundMode:'anything'});
    assert.equal(state.style,style);assert.equal(m.dualGraphicStyle(style),true);
    assert.equal(state.backgroundColor,'#08262b');assert.equal(state.ownerAccent,'#ffc58f');assert.equal(state.backgroundMode,'solid');
    const [official,owner]=m.graphicEstimateSections(state);assert.equal(official.pressure,870);assert.equal(official.wind.knots,165);assert.equal(owner.wind,null);assert.equal(owner.pressure,null);
  }
});

test('photo, cards and footer stay apart and within square, portrait and landscape exports',async()=>{
  const m=await model;
  for(const style of ['ocean-glass','atlas'])for(const aspect of ['1:1','9:16','4:3','16:9','3:2','2.39:1'])for(const width of [1024,2048,3072]) {
    const state=m.normalizeGraphic({style,aspect,width,note:'A short explanation.'}),dimensions=m.graphicDimensions(state),layout=m.comparisonSlideLayout(state,dimensions.width,dimensions.height);
    const overlaps=(a,b)=>a.x<b.x+b.width-.01&&a.x+a.width>b.x+.01&&a.y<b.y+b.height-.01&&a.y+a.height>b.y+.01;
    for(const box of [layout.photo,...layout.cards,layout.footer]){assert.ok(box.width>0&&box.height>0);assert.ok(box.x>=0&&box.y>=0);assert.ok(box.x+box.width<=dimensions.width+.01);assert.ok(box.y+box.height<=dimensions.height+.01);}
    for(const card of layout.cards){assert.equal(overlaps(card,layout.photo),false);assert.equal(overlaps(card,layout.footer),false);}
    assert.equal(overlaps(...layout.cards),false);
    assert.deepEqual(m.graphicPhotoArea(style,dimensions.width,dimensions.height,state),layout.photo);
  }
});

test('drawing uses the supplied image without stretching and includes both sets of numbers in PNG rendering',async()=>{
  const m=await model,image={width:1600,height:900};
  for(const style of ['ocean-glass','atlas'])for(const aspect of ['1:1','9:16','16:9']) {
    const {ctx,calls,stack}=drawingContext();
    m.drawCycloneGraphic(ctx,image,{style,aspect,texture:0,name:'TIP',year:'1979',officialWind:165,officialPressure:870,ownerWind:170,ownerPressure:868,note:'',font:'georgia'});
    const words=calls.filter(call=>'value'in call).map(call=>call.value);
    for(const value of ['Tip','Official estimate','My estimate','870.0','868.0','195.6','mph'])assert.ok(words.includes(value),`${style}/${aspect}: ${value}`);
    const photos=calls.filter(call=>call.image);assert.equal(photos.length,1);assert.ok(Math.abs(photos[0].width/photos[0].height-image.width/image.height)<1e-10);assert.equal(stack.length,0);
    for(const call of calls){assert.ok(Number.isFinite(call.x)&&Number.isFinite(call.y));}
  }
});

test('the optional blurred background uses the same original image and insets fit inside the circular photo',async()=>{
  const m=await model,image={width:1024,height:1024},inset={width:900,height:600};
  const state=m.normalizeGraphic({style:'ocean-glass',backgroundMode:'photo',texture:0,note:''}),photo=m.graphicPhotoArea(state.style,1024,1024,state),box=m.graphicInsetFrame(image,inset,state);
  for(const x of [box.x,box.x+box.width])for(const y of [box.y,box.y+box.height])assert.ok(Math.hypot(x-photo.x-photo.width/2,y-photo.y-photo.height/2)<=photo.width/2+.01);
  const {ctx,calls}=drawingContext();m.drawCycloneGraphic(ctx,image,state,{},inset);
  assert.equal(calls.filter(call=>call.image===image).length,2);assert.equal(calls.filter(call=>call.image===inset).length,1);
});

test('Satellite Cover keeps the original photo full-frame and identifies the selected estimates',async()=>{
  const m=await model,image={width:1024,height:1024};
  for(const aspect of ['1:1','9:16','16:9'])for(const estimateSource of ['official','owner']){
    const {ctx,calls}=drawingContext(),state=m.normalizeGraphic({style:'satellite-cover',aspect,name:'POLO',year:'2026',identifier:'EP172026',estimateSource,wind:155,pressure:900,showCounter:true});
    assert.equal(state.style,'satellite-cover');assert.equal(m.dualGraphicStyle(state.style),false);
    m.drawCycloneGraphic(ctx,image,state);
    const words=calls.filter(call=>'value'in call).map(call=>call.value);
    for(const value of ['POLO','178.4','900.0','MAXIMUM WIND','CENTRAL PRESSURE',estimateSource==='owner'?'MY ESTIMATE':'OFFICIAL FIGURES'])assert.ok(words.includes(value));
    const photos=calls.filter(call=>call.image);assert.equal(photos.length,1);assert.ok(photos[0].width>=m.graphicDimensions(state).width);assert.ok(photos[0].height>=m.graphicDimensions(state).height);
    assert.match(m.graphicFilename(state),/satellite-cover/);
    const dims=m.graphicDimensions(state),layout=m.satelliteCoverLayout(dims.width,dims.height,135);
    assert.ok(layout.titleY+108*layout.unit*1.35<layout.footerY);assert.ok(layout.note.y>dims.height*.4);
  }
  const {ctx,calls}=drawingContext();m.drawCycloneGraphic(ctx,image,{style:'satellite-cover',wind:'',pressure:'',note:''});
  assert.equal(calls.filter(call=>call.value==='—').length,2);
});
