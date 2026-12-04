const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const model=import(pathToFileURL(path.join(__dirname,'../tropical-cyclone-graphic.js')).href);

function context(){
  const calls=[],stack=[],gradients=[];
  const ctx={font:'500 16px Arial',textAlign:'left',filter:'none',letterSpacing:'0px',fillStyle:'#fff',
    save(){stack.push({font:this.font,textAlign:this.textAlign,filter:this.filter,letterSpacing:this.letterSpacing,fillStyle:this.fillStyle});},restore(){Object.assign(this,stack.pop());},
    clearRect(){},fillRect(){},beginPath(){},roundRect(){},clip(){},fill(){},stroke(){},moveTo(){},lineTo(){},translate(){},scale(){},
    createLinearGradient(...coords){const stops=[];gradients.push({coords,stops});return {addColorStop(offset,color){stops.push([offset,color]);}};},
    createRadialGradient(...coords){const stops=[];gradients.push({coords,stops});return {addColorStop(offset,color){stops.push([offset,color]);}};},
    measureText(value){const size=Number(this.font.match(/([\d.]+)px/)?.[1]||16),width=String(value).length*(size*.55+parseFloat(this.letterSpacing||0));return {width,actualBoundingBoxLeft:size*.035,actualBoundingBoxRight:width+size*.035,actualBoundingBoxAscent:size*.75,actualBoundingBoxDescent:size*.20};},
    fillText(value,x,y){const m=this.measureText(value);calls.push({text:String(value),x,y,font:this.font,color:this.fillStyle,left:x-Math.max(0,m.actualBoundingBoxLeft),right:x+Math.max(m.width,m.actualBoundingBoxRight),top:y-m.actualBoundingBoxAscent,bottom:y+m.actualBoundingBoxDescent});},
    drawImage(image,x,y,width,height){calls.push({image,x,y,width,height,filter:this.filter});}
  };
  return {ctx,calls,stack,gradients};
}

test('Clean glass is independent, preserves exact title case and existing numeric formatting',async()=>{
  const m=await model,state=m.normalizeGraphic({style:'clean-glass',name:'Polo',year:'2026',identifier:'',subtitle:'Hurricane 17E / Eastern Pacific',officialWind:155,officialPressure:900,ownerWind:165,ownerPressure:1000.24,note:''});
  assert.equal(state.font,'cormorantGaramond');assert.equal(state.ownerAccent,'#9fe8dc');assert.equal(state.coverFilter,'none');
  assert.equal(m.dualGraphicStyle(state.style),true);
  const r=context();m.drawCycloneGraphic(r.ctx,{width:1600,height:900},state);
  const words=r.calls.filter(c=>c.text).map(c=>c.text);
  for(const value of ['Polo','2026  ·  Hurricane 17E / Eastern Pacific','Official estimate','My estimate','Wind','Pressure','178.4','900.0','1000.2','155.0 kt','mph','mb'])assert.ok(words.includes(value),value);
  assert.equal(words.filter(value=>value==='Wind').length,1);assert.equal(words.filter(value=>value==='Pressure').length,1);
  assert.equal(words.includes('INTENSITY COMPARISON'),false);
  const title=r.calls.find(c=>c.text==='Polo');assert.match(title.font,/italic 600 .*Cormorant Garamond/);assert.equal(title.color,'#ffffff');
  assert.equal(r.calls.find(c=>c.text==='1000.2').color,'#9fe8dc');assert.equal(r.stack.length,0);
  assert.match(m.graphicFilename(state),/clean-glass/);
});

test('all export sizes, font options, long names and pressure widths stay inside the common margins',async()=>{
  const m=await model;
  for(const font of Object.keys(m.GRAPHIC_FONTS))for(const aspect of ['1:1','9:16','16:9','2.39:1'])for(const width of [1024,2048,3072]){
    const state=m.normalizeGraphic({style:'clean-glass',font,aspect,width,name:'Very long tropical cyclone name with mixed Case and italic overhangs',officialPressure:999,ownerPressure:1000.4,ownerWind:170,note:''});
    const size=m.graphicDimensions(state),layout=m.cleanGlassLayout(state,size.width,size.height),r=context();m.drawCycloneGraphic(r.ctx,null,state);
    assert.ok(Math.abs(layout.panel.y+layout.panel.height-(size.height-layout.margin))<.001);
    assert.ok(Math.abs(layout.panel.y-(layout.metadata.y+layout.metadata.height)-layout.margin)<.001);
    for(const c of r.calls.filter(c=>c.text)){
      assert.ok(c.left>=layout.margin-.01&&c.right<=width-layout.margin+.01,`${font}/${aspect}/${width}: ${c.text} horizontal`);
      assert.ok(c.top>=layout.margin-.01&&c.bottom<=size.height-layout.margin+.01,`${font}/${aspect}/${width}: ${c.text} vertical`);
    }
    const right=value=>r.calls.find(c=>c.text===value).right;
    assert.ok(Math.abs(right('178.4')-right('999.0'))<.001);assert.ok(Math.abs(right('195.6')-right('1000.4'))<.001);
    assert.equal(r.stack.length,0);
  }
});

test('the clean look has no panel or blurred photo copy; no-image fallback conceals the bottom edge',async()=>{
  const m=await model,image={width:1600,height:900};
  for(const source of [image,null]){
    const r=context(),state=m.normalizeGraphic({style:'clean-glass',officialWind:'',officialPressure:'',ownerWind:'',ownerPressure:'',note:''});
    m.drawCycloneGraphic(r.ctx,source,state,{zoom:1.5,x:25,y:75});
    const photos=r.calls.filter(c=>c.image);assert.equal(photos.length,source?1:0);
    if(source){assert.ok(photos[0].filter.includes('saturate(.88)'));assert.equal(photos[0].filter.includes('blur('),false);assert.equal(photos[0].width/photos[0].height,1600/900);}
    assert.equal(r.calls.filter(c=>c.text==='—').length,4);
    assert.equal(r.calls.filter(c=>c.text==='Add a satellite image').length,0);
    assert.ok(r.gradients.some(g=>g.stops.at(-1)?.[1]==='#080610'&&g.coords[3]===1024));
  }
});

test('Photo editorial retains both estimates and dedicates the upper image to the cyclone',async()=>{
  const m=await model,image={width:1600,height:900};
  const state=m.normalizeGraphic({style:'photo-editorial',name:'Polo',identifier:'',subtitle:'Hurricane 17E / Eastern Pacific',officialWind:155,officialPressure:892,ownerWind:170,ownerPressure:889.5,note:''});
  assert.equal(state.style,'photo-editorial');assert.equal(m.dualGraphicStyle(state.style),true);assert.equal(state.coverFilter,'violet');assert.equal(state.ownerAccent,'#a9e3dc');
  const r=context();m.drawCycloneGraphic(r.ctx,image,state);
  const layout=m.photoEditorialLayout(state,1024,1024),words=r.calls.filter(c=>c.text).map(c=>c.text);
  for(const value of ['Polo','Official estimate','My estimate','178.4','195.6','892.0','889.5','155.0 kt','170.0 kt'])assert.ok(words.includes(value),value);
  assert.ok(layout.footer.y>1024*.72);
  assert.equal(r.calls.filter(c=>c.image).length,1);assert.equal(r.stack.length,0);
  assert.match(m.graphicFilename(state),/photo-editorial/);
});

test('compact editorial typography stays in bounds for every format, font, and long names',async()=>{
  const m=await model;
  for(const font of Object.keys(m.GRAPHIC_FONTS))for(const aspect of ['1:1','16:9','9:16','2.39:1'])for(const name of ['Polo','Very long tropical cyclone name with mixed Case and italic overhangs'])for(const textScale of [100,135]){
    const state=m.normalizeGraphic({style:'photo-editorial',font,aspect,name,textScale,officialPressure:1000.4,ownerWind:170,ownerPressure:'',note:''});
    const size=m.graphicDimensions(state),layout=m.photoEditorialLayout(state,size.width,size.height),r=context();m.drawCycloneGraphic(r.ctx,null,state);
    for(const c of r.calls.filter(c=>c.text)){
      assert.ok(c.left>=layout.margin-.01&&c.right<=size.width-layout.margin+.01,`${font}/${aspect}/${textScale}/${name}: ${c.text} horizontal`);
      assert.ok(c.top>=layout.margin-.01&&c.bottom<=size.height-layout.margin+.01,`${font}/${aspect}/${textScale}/${name}: ${c.text} vertical`);
    }
  }
});

test('Prism uses the original photograph and retains the independent estimate footer',async()=>{
  const m=await model,image={width:1600,height:900},state=m.normalizeGraphic({style:'prism',name:'Polo',officialWind:155,officialPressure:892,ownerWind:170,ownerPressure:889.5,note:''});
  assert.equal(state.style,'prism');assert.equal(state.coverFilter,'none');assert.equal(state.ownerAccent,'#a9e3dc');
  assert.equal(m.dualGraphicStyle(state.style),true);assert.match(m.graphicFilename(state),/prism/);
  const r=context();m.drawCycloneGraphic(r.ctx,image,state);
  const words=r.calls.filter(c=>c.text).map(c=>c.text);
  for(const value of ['Polo','Official estimate','My estimate','178.4','195.6','892.0','889.5','155.0 kt','170.0 kt'])assert.ok(words.includes(value),value);
  const photos=r.calls.filter(c=>c.image);assert.equal(photos.length,1);assert.equal(photos[0].image,image);assert.match(photos[0].filter,/contrast\(1.08\)/);
  assert.ok(Math.abs(photos[0].width/photos[0].height-image.width/image.height)<1e-10);assert.equal(r.stack.length,0);
  const blank=context();m.drawCycloneGraphic(blank.ctx,null,{...state,ownerWind:'',ownerPressure:''});assert.equal(blank.calls.filter(c=>c.text==='—').length,2);
});
