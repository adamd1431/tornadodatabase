const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const Thumbnail=require('../title-thumbnail.js');
const html=fs.readFileSync(require.resolve('../generator.html'),'utf8');
function fn(name){const start=html.indexOf('function '+name+'('),end=html.slice(start+1).search(/\n(?:async )?function /);return html.slice(start,end<0?html.length:start+1+end);}
function canvas(w=1800,h=1800){
  const object={width:w,height:h},text=[];
  const ctx={canvas:object,text,font:'40px Arial',save(){},restore(){},beginPath(){},roundRect(){},clip(){},fill(){},stroke(){},fillRect(){},moveTo(){},lineTo(){},drawImage(){},putImageData(){},
    createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},
    createLinearGradient(){return {addColorStop(){}};},createRadialGradient(){return {addColorStop(){}};},
    measureText(value){const size=parseFloat(this.font.match(/([\d.]+)px/)[1]);return {width:value.length*size*.52,actualBoundingBoxAscent:size*.8,actualBoundingBoxDescent:size*.2};},
    fillText(value,x,y){text.push({value,x,y,font:this.font,color:this.fillStyle});}};
  object.getContext=()=>ctx;return object;
}
test('the thumbnail has three distinct crop frames and the cropper uses the selected one',()=>{
  const grid=Thumbnail.layout();assert.equal(grid.photos.length,3);
  const [main,top,bottom]=grid.photos;assert.ok(main.width>top.width);assert.ok(top.y+top.height<bottom.y);assert.equal(main.y,top.y);
  for(const box of grid.photos)assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=1800&&box.y+box.height<grid.caption.y);
  const c=vm.createContext({TitleThumbnail:Thumbnail,getLayoutMode:()=> 'thumbnail',cropFrameKind:'slot',modalTargetIdx:1,isTop30TitlePhotoCropTarget:()=>false,isTop30SecondPhotoCropTarget:()=>false});
  vm.runInContext(fn('getImgBox')+fn('getCropBox')+fn('getRequiredSlotCount'),c);
  assert.deepEqual({...vm.runInContext('getImgBox(0)',c)},{width:1042,height:1124});
  assert.deepEqual({...vm.runInContext('getCropBox()',c)},{width:662,height:514});
  c.modalTargetIdx=2;assert.equal(vm.runInContext('getCropBox().height',c),586);
  assert.equal(vm.runInContext('getRequiredSlotCount()',c),3);
});
test('the renderer preserves selected photos, editable wording and highlight color',()=>{
  const target=canvas(),photos=[],items=[{img:{id:1}},{img:{id:2}},{img:{id:3}}];
  Thumbnail.render(target.getContext('2d'),{items,intro:'My strongest',highlight:'30',title:'Tropical cyclones',subtitle:'ranked by peak intensity',caption:'Pictured: an example cyclone',accent:'#00ccaa',createCanvas:canvas,drawPhoto(ctx,slot,box){photos.push({slot,box});}});
  assert.deepEqual(photos.map(p=>p.slot),items);
  assert.deepEqual(photos.map(p=>p.box),Thumbnail.layout().photos);
  assert.ok(target.getContext('2d').text.some(t=>t.value==='30'&&t.color==='#00ccaa'));
  assert.ok(target.getContext('2d').text.some(t=>t.value==='Tropical cyclones'));
});
test('long titles and captions fit, and missing photos are clearly placeholders',()=>{
  for(const font of Object.keys(Thumbnail.FONTS)){
    const target=canvas(),result=Thumbnail.render(target.getContext('2d'),{font,title:'A very long custom ranking title '.repeat(6),subtitle:'A custom subtitle '.repeat(10),caption:'W'.repeat(240),highlight:'',size:140,createCanvas:canvas});
    for(const [i,key] of ['intro','title','subtitle'].entries()){
      assert.ok(result.text[i].width<=result.layout[key].width+1);assert.ok(result.text[i].height<=result.layout[key].height+1);
    }
    assert.ok(result.caption.width<=result.layout.caption.width);
    assert.ok(target.getContext('2d').text.some(t=>t.value==='Main photo'));
  }
});
test('thumbnail text and styling save separately, reload, and participate in undo history',()=>{
  const ids=['intro','highlight','title','subtitle','caption','accent','color','background','font','size','radius','border','texture'].map(key=>'thumb-'+key);
  const controls=Object.fromEntries(ids.map(id=>[id,{type:id==='thumb-texture'?'checkbox':'text',value:id,checked:true}]));let saved;
  const c=vm.createContext({THUMBNAIL_CONTROL_IDS:ids,document:{getElementById:id=>controls[id]},localStorage:{setItem(key,value){assert.equal(key,'utwx:thumbnailMaker:v1');saved=value;},getItem:()=>saved}});
  vm.runInContext(fn('saveThumbnailDraft')+fn('loadThumbnailDraft'),c);vm.runInContext('saveThumbnailDraft()',c);
  controls['thumb-title'].value='Changed';controls['thumb-texture'].checked=false;vm.runInContext('loadThumbnailDraft()',c);
  assert.equal(controls['thumb-title'].value,'thumb-title');assert.equal(controls['thumb-texture'].checked,true);
  assert.match(html,/PRESET_CONTROL_IDS = \[[\s\S]*?\.\.\.THUMBNAIL_CONTROL_IDS/);
  assert.match(html,/mode'\) === 'thumbnail'/);assert.match(html,/'title-thumbnail\.png'/);
});
