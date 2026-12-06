import { cycloneYear, cycloneWindLabel, cycloneIntensityLabel } from './cyclones.js';
import { graphicFontRequests, graphicCanvasFont } from './graphic-fonts.js';
import { DEFAULT_GRAPHIC, CLEAN_GLASS_APPEARANCE, PHOTO_EDITORIAL_APPEARANCE, PRISM_APPEARANCE, normalizeGraphic, graphicDimensions, graphicWind, graphicLabels, graphicTopLeftBadge, graphicEstimateValues, graphicStormDetails, graphicFilename, shortStormName, imageFrame, drawCycloneGraphic, graphicPhotoArea, graphicInsetFrame, graphicCornerRadius, dualGraphicStyle, comparisonGraphicStyle, clamp } from './tropical-cyclone-graphic.js?v=prism-3';
import { cachedPublicMediaUrl } from './media-delivery.js';
import { loadPublicCatalog } from './public-catalog.js';
import { waitForGeneratorAccess } from './generator-access.js?v=admin-1';

let cycloneGeneratorInitialized=false;
async function initializeAuthorizedCycloneGenerator() {
if(cycloneGeneratorInitialized||document.documentElement.dataset.generatorAccess!=='allowed')return;
cycloneGeneratorInitialized=true;

const get=id=>document.getElementById(id),form=get('graphicForm'),canvas=get('graphicCanvas'),context=canvas.getContext('2d');
const controls={name:'stormName',identifier:'stormId',wind:'stormWind',pressure:'stormPressure',peak:'peakNumber',total:'peakTotal',showCounter:'showCounter',note:'stormNote',heading:'intensityHeading',aspect:'aspectRatio',ratioWidth:'ratioWidth',ratioHeight:'ratioHeight',width:'outputWidth',font:'fontFace',color:'textColor',pressureUnit:'pressureUnit',textScale:'textScale',subtitleScale:'subtitleScale',noteScale:'noteScale',insetWidth:'insetWidth',insetHeight:'insetHeight',insetRight:'insetRight',insetBottom:'insetBottom',backdrop:'backdrop',topShadow:'topShadow',bottomShadow:'bottomShadow',shadow:'textShadow',style:'slideStyle',accent:'auraAccent',auraStrength:'auraStrength',estimateSource:'estimateSource',texture:'auraTexture',year:'stormYear',officialWind:'officialWind',officialPressure:'officialPressure',ownerWind:'ownerWind',ownerPressure:'ownerPressure',topLeftBadge:'topLeftBadge',rank:'rankingNumber',subtitle:'stormSubtitle',monochrome:'monochromeImage',enhance:'enhanceImage',headingAlign:'headingAlign',outline:'slideOutline',outlineColor:'outlineColor',cornerRadius:'cornerRadius',headingGlow:'headingGlow',backgroundMode:'comparisonBackground',backgroundColor:'comparisonBackgroundColor',ownerAccent:'comparisonOwnerAccent',coverFilter:'coverFilter',coverFilterAmount:'coverFilterAmount'};
const windFields=['wind','officialWind','ownerWind'],mphPerKnot=1.1507794480235;
let windInputUnit='knots',fontLoading=false,fontVersion=0;
const graphicFontLoads=new Map();
function loadGraphicFont(key,clean=false){
  if(!document.fonts?.load)return Promise.resolve(true);
  const cacheKey=clean?`${key}:clean-glass`:key,requests=graphicFontRequests(key);
  if(clean)requests.push(graphicCanvasFont(key,32,'italic 600'),graphicCanvasFont('inter',32,'500'));
  if(!graphicFontLoads.has(cacheKey))graphicFontLoads.set(cacheKey,Promise.all(requests.map(font=>document.fonts.load(font,'0123456789 Tropical Cyclone'))).then(groups=>{for(const face of new Set(groups.flat())){try{if('featureSettings' in face)face.featureSettings='"lnum" 1';}catch{}}return true;}).catch(()=>false));
  return graphicFontLoads.get(cacheKey);
}
async function prepareGraphicFont(){
  const run=++fontVersion,key=readState().font;fontLoading=true;scheduleRender();
  if(!imageLoading&&!insetLoading&&!exporting)status('Loading font…');
  try{const loaded=await loadGraphicFont(key,readState().style==='clean-glass');if(run===fontVersion&&!imageLoading&&!insetLoading&&!exporting)status(loaded?'Ready. Edit the details or download your graphic.':'This font is unavailable on this device. Its fallback is shown and can be exported.',!loaded);}
  finally{if(run===fontVersion){fontLoading=false;scheduleRender();}}
}
let image=null,imageVersion=0,imageLoading=false,insetImage=null,insetVersion=0,insetLoading=false,insetPreviewUrl=null,insetManual=false,exporting=false,renderRequest=0,appliedStorm=null,activeStyle='aura';
const styleAppearance={prism:{...PRISM_APPEARANCE},'photo-editorial':{...PHOTO_EDITORIAL_APPEARANCE},'clean-glass':{...CLEAN_GLASS_APPEARANCE},'satellite-cover':{coverFilter:'vice',coverFilterAmount:58,font:'inter',accent:'#9debe3',ownerAccent:'#ff9dc6',color:'#fff2e9',auraStrength:42,headingAlign:'left',cornerRadius:0},'ocean-glass':{font:'cormorantGaramond',accent:'#95dfcb',ownerAccent:'#ffc58f',backgroundColor:'#08262b',backgroundMode:'solid',color:'#edf7f2',auraStrength:22,headingAlign:'left',cornerRadius:28},atlas:{font:'barlowCondensed',accent:'#a9d2ee',ownerAccent:'#e9bb82',backgroundColor:'#101b27',backgroundMode:'solid',color:'#f3f7fa',auraStrength:12,headingAlign:'left',cornerRadius:14},aura:{font:'inter',accent:'#b13c97',color:'#ffffff',auraStrength:17,headingAlign:'center',cornerRadius:32},'new-aura':{font:'inter',accent:'#a88bdf',color:'#ffffff',auraStrength:17,headingAlign:'left',cornerRadius:28},aesthetic:{font:'inter',accent:'#bcb4ef',color:'#ffffff',auraStrength:17,headingAlign:'center',cornerRadius:28},aesthetic2:{font:'barlowCondensed',accent:'#ba5c33',color:'#342920',auraStrength:17,headingAlign:'center',cornerRadius:28},'old-aura':{font:'arial',accent:'#a7b7ff',color:'#ffffff',auraStrength:68},classic:{font:'arial',accent:'#b9d4f4',color:'#ffffff',auraStrength:55}};
let frame={zoom:1,x:50,y:50,fit:'cover'};
const status=(message,error=false)=>{get('graphicStatus').textContent=message;get('graphicStatus').classList.toggle('error',error);};
function readState(){const data={};for(const [key,id]of Object.entries(controls)){const el=get(id);if(el)data[key]=el.type==='checkbox'?el.checked:el.value;}if(!insetManual)for(const key of ['insetWidth','insetHeight','insetRight','insetBottom'])data[key]=DEFAULT_GRAPHIC[key];if(windInputUnit==='mph')for(const key of windFields)if(data[key]!=='')data[key]=Number(data[key])/mphPerKnot;return normalizeGraphic(data);}
function writeFields(values){for(const [key,value]of Object.entries(values)){const el=get(controls[key]);if(!el)continue;if(el.type==='checkbox')el.checked=!!value;else el.value=windFields.includes(key)&&value!==null&&value!==''?Number((Number(value)*(windInputUnit==='mph'?mphPerKnot:1)).toFixed(4)):value;}}
function validateCounter(){get('peakNumber').setCustomValidity(Number(get('peakNumber').value)>Number(get('peakTotal').value)?'Peak number cannot be greater than total peaks.':'');}
function render(){
  renderRequest=0;const state=readState(),custom=get('aspectRatio').value==='custom';
  get('customRatioFields').hidden=!custom;
  let ratioError='';
  for(const id of ['ratioWidth','ratioHeight']){
    const field=get(id);field.disabled=!custom;field.required=custom;
    const valid=!custom||field.value!==''&&Number.isFinite(Number(field.value))&&Number(field.value)>0;
    field.setCustomValidity(valid?'':'Enter a ratio value greater than zero.');
    if(!valid)ratioError='Enter a width and height greater than zero.';
  }
  let dims;
  if(!ratioError)try{dims=graphicDimensions(state);}catch(error){ratioError=error.message;}
  get('ratioError').textContent=ratioError;get('ratioError').hidden=!ratioError;
  if(ratioError){get('downloadGraphic').disabled=true;return;}
  if(canvas.width!==dims.width||canvas.height!==dims.height){canvas.width=dims.width;canvas.height=dims.height;}
  const graphic=drawCycloneGraphic(context,image,state,frame,insetImage);
  get('insetImageOptions').hidden=!insetImage;
  const insetBox=graphicInsetFrame(image,insetImage,state,frame,context);
  const pixels=insetBox?{insetWidth:Math.round(insetBox.width),insetHeight:Math.round(insetBox.height),insetRight:Math.round(insetBox.rightGap),insetBottom:Math.round(insetBox.bottomGap)}:{};
  for(const key of ['insetWidth','insetHeight','insetRight','insetBottom']){
    const field=get(key);field.disabled=!insetImage;
    if(insetBox&&document.activeElement!==field)field.value=pixels[key];
    if(insetBox)field.max=Math.floor(key==='insetWidth'||key==='insetRight'?insetBox.maxWidth:insetBox.maxHeight);
  }
  get('insetLayoutHint').textContent=insetBox?`Shown: ${Math.round(insetBox.width)} × ${Math.round(insetBox.height)} px · ${Math.round(insetBox.rightGap)} px from right · ${Math.round(insetBox.bottomGap)} px from bottom.`:'Pixels in the exported PNG. Values stay inside the photo.';
  get('dimensions').textContent=`${dims.width} × ${dims.height}`;
  const wind=graphicWind(state.wind);get('windConversion').textContent=state.windMissing?'Enter a wind estimate.':`${wind.mph.toFixed(1)} mph · ${wind.kph.toFixed(1)} km/h`;
  const missing=[state.windMissing?'wind':'',state.pressureMissing?'pressure':''].filter(Boolean);
  const officialLabel=dualGraphicStyle(state.style)?'Official estimates (JTWC)':'Official figures';
  const designed=comparisonGraphicStyle(state.style),cover=['satellite-cover','clean-glass','photo-editorial','prism'].includes(state.style);get('comparisonAppearance').hidden=!(designed||cover);get('comparisonBackgroundField').hidden=cover;get('comparisonBackgroundColorField').hidden=cover;get('accentLabel').textContent=designed||cover?'Official estimate color':'Aura color';
  get('coverFilterControls').hidden=!cover;get('coverFilterAmount').disabled=state.coverFilter==='none';get('coverFilterAmountValue').value=`${state.coverFilterAmount}%`;
  const dual=dualGraphicStyle(state.style);get('estimateSourceField').hidden=dual;get('singleEstimateFields').hidden=dual;get('dualEstimateFields').hidden=!dual;
  get('titleAlignmentField').hidden=!dual||cover;get('auraBadgeOptions').hidden=!dual||cover;get('topLeftBadge').disabled=!dual||cover;get('headingAlign').disabled=!dual||cover;get('headingGlow').disabled=!dual||cover;
  const ranked=dual&&!cover&&state.topLeftBadge==='rank';get('rankingField').hidden=!ranked;get('rankingNumber').disabled=!ranked;get('rankingNumber').required=ranked;
  get('rankingPreview').textContent=designed?`Displayed as NO. ${state.rank} in the slide header.`:`Displayed as ${state.rank} inside a hurricane outline, at the same size as the title.`;
  get('pickerEstimateField').hidden=dual||pickerTarget==='inset';get('dualPickerHint').hidden=!dual&&pickerTarget!=='inset';get('dualPickerHint').textContent=pickerTarget==='inset'?'Choose the second image for your inset.':'Includes official estimates and my estimate.';
  for(const id of ['stormWind','stormPressure','estimateSource','pickerEstimateSource'])get(id).disabled=dual;
  for(const id of ['officialWind','officialPressure','ownerWind','ownerPressure'])get(id).disabled=!dual;
  for(const id of ['estimateSource','pickerEstimateSource'])get(id).querySelector('[value="official"]').textContent=officialLabel;
  get('estimateSourceHint').textContent=missing.length?`Enter ${missing.join(' and ')} for ${state.estimateSource==='owner'?'my estimate':officialLabel.toLowerCase()}.`:'The selected source is shown on your graphic.';
  get('stormYearField').hidden=!dual&&state.style!=='satellite-cover';get('stormYear').disabled=!dual&&state.style!=='satellite-cover';
  get('stormSubtitleField').hidden=!dual&&state.style!=='satellite-cover';get('stormSubtitle').disabled=!dual&&state.style!=='satellite-cover';get('subtitleScaleOptions').hidden=!dual&&state.style!=='satellite-cover';get('subtitleScale').disabled=!dual&&state.style!=='satellite-cover';get('monochromeImage').disabled=!dual;get('slideOutline').disabled=!dual;get('cornerRadius').disabled=!dual;get('outlineColorField').hidden=!dual||state.outline!=='custom';get('outlineColor').disabled=!dual||state.outline!=='custom';
  get('intensityHeadingField').hidden=dual||state.style==='satellite-cover';get('intensityHeading').disabled=dual||state.style==='satellite-cover';
  get('imagePositionHint').textContent=cover?'Drag the photo to keep the eye above the title and estimates.':designed?'Drag the photo to center the eye within the frame.':dual?'Drag the preview to center the eye between the title and estimates.':'Drag the preview to keep the eye in the open space above the title.';
  get('auraStrengthLabel').textContent=state.style==='prism'?'Prism glow':cover?'Edge shading':'Aura intensity';
  get('auraStrengthHint').textContent=state.style==='prism'?'Adjust the colored photo trails around the bright cloud core.':cover?'Shade all four edges while keeping the cyclone’s center clear.':dual?'Adjust depth and image contrast.':'Adjust the glow and vignette to suit your image.';
  get('zoomValue').value=`${Math.round(frame.zoom*100)}%`;get('textScaleValue').value=`${state.textScale}%`;for(const key of ['subtitleScale','noteScale'])get(key+'Value').value=`${state[key]}%`;get('backdropValue').value=`${state.backdrop}%`;
  const auraOptions=get('auraOptions');if(auraOptions)auraOptions.hidden=state.style==='classic';
  const auraValue=get('auraStrengthValue');if(auraValue)auraValue.value=`${state.auraStrength}%`;
  get('auraTextureOptions').hidden=!dual||cover;get('auraTextureValue').value=`${state.texture}%`;
  get('legacyBackdropOptions').hidden=dual;
  for(const key of ['topShadow','bottomShadow']){get(key).disabled=!dual;get(key+'Value').value=state[key]===DEFAULT_GRAPHIC[key]?`${state[key]}% (default)`:`${state[key]}%`;}
  get('resetShadows').disabled=!dual;
  get('previewShell').dataset.style=state.style;
  const radius=graphicCornerRadius(state);get('cornerRadiusValue').value=`${radius} px`;
  get('previewShell').style.borderRadius=dual?`${radius/1024*100}% / ${radius*(dims.width/1024)/dims.height*100}%`:'';
  canvas.setAttribute('aria-label',`${graphic.labels.title}. ${ranked?graphicTopLeftBadge(state)+'. ':''}${graphic.labels.estimate}. ${graphic.labels.wind}. ${graphic.labels.pressure}. Drag to position the image; use arrow keys to pan.`);
  validateCounter();get('downloadGraphic').disabled=(!image&&!['clean-glass','photo-editorial','prism'].includes(state.style))||imageLoading||insetLoading||exporting||fontLoading;
}
function scheduleRender(){if(!renderRequest)renderRequest=requestAnimationFrame(render);}
form.addEventListener('submit',event=>event.preventDefault());
form.addEventListener('input',event=>{
  if(['insetWidth','insetHeight','insetRight','insetBottom'].includes(event.target.id)){
    insetManual=true;
    if(insetImage&&get('insetKeepRatio').checked&&Number(event.target.value)>0){
      if(event.target.id==='insetWidth')get('insetHeight').value=Math.max(1,Math.round(Number(event.target.value)*insetImage.height/insetImage.width));
      if(event.target.id==='insetHeight')get('insetWidth').value=Math.max(1,Math.round(Number(event.target.value)*insetImage.width/insetImage.height));
    }
  }
  if(event.target.id==='zoom')frame.zoom=Number(event.target.value)/100;
  if(event.target.id==='imageFit')frame.fit=event.target.value;
  if(event.target.id==='stormName'&&appliedStorm&&shortStormName(event.target.value).toLowerCase()!==shortStormName(appliedStorm.name).toLowerCase())appliedStorm=null;
  scheduleRender();
});
form.addEventListener('change',scheduleRender);
get('windInputUnit').addEventListener('change',event=>{
  const state=readState();windInputUnit=event.target.value;
  writeFields(Object.fromEntries(windFields.map(key=>[key,key==='wind'&&state.windMissing?'':state[key]])));
  for(const label of document.querySelectorAll('[data-wind-unit]'))label.textContent=windInputUnit;
  for(const key of windFields)get(controls[key]).max=windInputUnit==='mph'?String(500*mphPerKnot):'500';
  scheduleRender();
});
get('slideStyle').addEventListener('change',()=>{
  const state=readState();styleAppearance[activeStyle]={font:state.font,accent:state.accent,auraStrength:state.auraStrength,color:state.color,headingAlign:state.headingAlign,cornerRadius:state.cornerRadius,backgroundMode:state.backgroundMode,backgroundColor:state.backgroundColor,ownerAccent:state.ownerAccent,coverFilter:state.coverFilter,coverFilterAmount:state.coverFilterAmount};
  activeStyle=state.style;writeFields(styleAppearance[activeStyle]);prepareGraphicFont();scheduleRender();
});
get('fontFace').addEventListener('change',prepareGraphicFont);
function changeEstimateSource(value){
  get('estimateSource').value=value;get('pickerEstimateSource').value=value;
  if(appliedStorm)useStormDetails(appliedStorm);scheduleRender();
}
get('estimateSource').addEventListener('change',event=>changeEstimateSource(event.target.value));
get('pickerEstimateSource').addEventListener('change',event=>changeEstimateSource(event.target.value));
get('resetShadows').addEventListener('click',()=>{writeFields({topShadow:DEFAULT_GRAPHIC.topShadow,bottomShadow:DEFAULT_GRAPHIC.bottomShadow});scheduleRender();});
get('resetCrop').addEventListener('click',()=>{frame={zoom:1,x:50,y:50,fit:get('imageFit').value};get('zoom').value=100;scheduleRender();});
get('resetDetails').addEventListener('click',()=>{appliedStorm=null;writeFields(Object.fromEntries(['name','year','identifier','subtitle','wind','pressure','officialWind','officialPressure','ownerWind','ownerPressure','peak','total','showCounter','note','heading','estimateSource'].map(key=>[key,DEFAULT_GRAPHIC[key]])));get('pickerEstimateSource').value=DEFAULT_GRAPHIC.estimateSource;scheduleRender();status('Storm details reset.');});

async function decodeImage(blob){
  if(!blob.type.startsWith('image/'))throw Error('Choose a PNG, JPG, WebP, or another image file.');
  if(blob.size>50*1024*1024)throw Error('Choose an image smaller than 50 MB.');
  if(typeof createImageBitmap==='function')return createImageBitmap(blob);
  const url=URL.createObjectURL(blob);
  try{
    const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('This image could not be opened.'));img.src=url;});
    if(img.naturalWidth*img.naturalHeight>80000000)throw Error('This image is too large to open here. Choose a smaller image.');
    const still=document.createElement('canvas');still.width=img.naturalWidth;still.height=img.naturalHeight;still.getContext('2d').drawImage(img,0,0);return still;
  }finally{URL.revokeObjectURL(url);}
}
async function setImage(source,label,{onLoaded=()=>{},allowed=()=>true}={}){
  const version=++imageVersion;imageLoading=true;scheduleRender();status('Opening image…');let next;
  try{
    let blob=source;
    if(!(source instanceof Blob)){
      const response=await fetch(cachedPublicMediaUrl(source),{credentials:'omit'});
      if(!response.ok)throw Error('The image could not be loaded. Try another image or upload a saved copy.');
      blob=await response.blob();
    }
    next=await decodeImage(blob);
    if(version!==imageVersion||!allowed()){next.close?.();if(version===imageVersion)status(image?'Ready. Choose another image or download your graphic.':'Choose an image to begin.');return false;}
    if(!next.width||!next.height||next.width*next.height>80000000){next.close?.();throw Error('This image is too large to open here. Choose a smaller image.');}
    image?.close?.();image=next;appliedStorm=null;frame={zoom:1,x:50,y:50,fit:get('imageFit').value};get('zoom').value=100;
    get('imageName').textContent=label;get('imageName').title=label;onLoaded();status('Ready. Edit the details or download your graphic.');return true;
  }catch(error){if(version===imageVersion)status(error.message||'The image could not be opened.',true);return false;}
  finally{if(version===imageVersion){imageLoading=false;scheduleRender();}}
}
async function setInsetImage(source,label,{allowed=()=>true}={}){
  const version=++insetVersion;insetLoading=true;scheduleRender();status('Opening second image…');
  try{
    let blob=source;
    if(!(blob instanceof Blob)){const response=await fetch(cachedPublicMediaUrl(source),{credentials:'omit'});if(!response.ok)throw Error('The second image could not be loaded.');blob=await response.blob();}
    const next=await decodeImage(blob);
    if(version!==insetVersion||!allowed()){next.close?.();return false;}
    if(!next.width||!next.height||next.width*next.height>80000000){next.close?.();throw Error('Choose a second image smaller than 80 megapixels.');}
    insetImage?.close?.();if(insetPreviewUrl)URL.revokeObjectURL(insetPreviewUrl);
    insetImage=next;if(insetManual&&get('insetKeepRatio').checked)get('insetHeight').value=Math.max(1,Math.round(Number(get('insetWidth').value)*insetImage.height/insetImage.width));insetPreviewUrl=URL.createObjectURL(blob);get('insetThumbnail').src=insetPreviewUrl;
    get('insetImageName').textContent=label;get('insetImageName').title=label;status('Second image added. Adjust its size or download your graphic.');return true;
  }catch(error){if(version===insetVersion)status(error.message||'The second image could not be opened.',true);return false;}
  finally{if(version===insetVersion){insetLoading=false;scheduleRender();}}
}
get('resetInsetLayout').addEventListener('click',()=>{insetManual=false;scheduleRender();});
get('insetKeepRatio').addEventListener('change',()=>{if(insetImage&&get('insetKeepRatio').checked){insetManual=true;get('insetHeight').value=Math.max(1,Math.round(Number(get('insetWidth').value)*insetImage.height/insetImage.width));scheduleRender();}});
get('insetUploadButton').addEventListener('click',()=>get('insetImageFile').click());
get('insetImageFile').addEventListener('change',()=>{const file=get('insetImageFile').files?.[0];get('insetImageFile').value='';if(file)setInsetImage(file,file.name);});
get('removeInsetImage').addEventListener('click',()=>{insetVersion++;insetLoading=false;insetManual=false;insetImage?.close?.();insetImage=null;if(insetPreviewUrl)URL.revokeObjectURL(insetPreviewUrl);insetPreviewUrl=null;get('insetThumbnail').removeAttribute('src');scheduleRender();status('Second image removed.');});
get('uploadButton').addEventListener('click',()=>get('imageFile').click());
get('imageFile').addEventListener('change',()=>{const file=get('imageFile').files?.[0];get('imageFile').value='';if(file)setImage(file,file.name);});
for(const zone of [get('imageDrop'),get('previewShell')]){
  let depth=0;
  zone.addEventListener('dragenter',event=>{if(!event.dataTransfer.types.includes('Files'))return;event.preventDefault();depth++;zone.classList.add('dragging');});
  zone.addEventListener('dragover',event=>{if(event.dataTransfer.types.includes('Files'))event.preventDefault();});
  zone.addEventListener('dragleave',()=>{if(--depth<=0){depth=0;zone.classList.remove('dragging');}});
  zone.addEventListener('drop',event=>{event.preventDefault();depth=0;zone.classList.remove('dragging');const file=[...event.dataTransfer.files].find(file=>file.type.startsWith('image/'));if(file)setImage(file,file.name);else status('Drop an image file here.',true);});
}
document.addEventListener('paste',event=>{
  if(event.target.closest('input,textarea,[contenteditable=true]'))return;
  const item=[...(event.clipboardData?.items||[])].find(item=>item.type.startsWith('image/'));
  const file=item?.getAsFile();if(file){event.preventDefault();setImage(file,'Pasted image');}
});
let drag=null;
canvas.addEventListener('pointerdown',event=>{
  if(!image||event.button!==0)return;
  canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);
  drag={id:event.pointerId,clientX:event.clientX,clientY:event.clientY,x:frame.x,y:frame.y};
});
canvas.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id)return;
  const state=readState(),bounds=canvas.getBoundingClientRect(),area=graphicPhotoArea(state.style,canvas.width,canvas.height,state,context),rect=imageFrame(image.width,image.height,area.width,area.height,frame),ratio=canvas.width/bounds.width;
  if(Math.abs(area.width-rect.width)>1)frame.x=clamp(drag.x+(event.clientX-drag.clientX)*ratio*100/(area.width-rect.width),0,100);
  if(Math.abs(area.height-rect.height)>1)frame.y=clamp(drag.y+(event.clientY-drag.clientY)*ratio*100/(area.height-rect.height),0,100);
  scheduleRender();
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>drag=null);
canvas.addEventListener('keydown',event=>{
  if(!image)return;
  const state=readState(),step=event.shiftKey?10:1,area=graphicPhotoArea(state.style,canvas.width,canvas.height,state,context),r=imageFrame(image.width,image.height,area.width,area.height,frame);
  const xSign=Math.sign(area.width-r.width),ySign=Math.sign(area.height-r.height);
  if(event.key==='ArrowLeft')frame.x=clamp(frame.x-step*xSign,0,100);
  else if(event.key==='ArrowRight')frame.x=clamp(frame.x+step*xSign,0,100);
  else if(event.key==='ArrowUp')frame.y=clamp(frame.y-step*ySign,0,100);
  else if(event.key==='ArrowDown')frame.y=clamp(frame.y+step*ySign,0,100);
  else if(['+','=','-'].includes(event.key)){frame.zoom=clamp(frame.zoom+(event.key==='-'?-.05:.05),1,4);get('zoom').value=Math.round(frame.zoom*100);}
  else return;
  event.preventDefault();scheduleRender();
});
get('jumpPreview').addEventListener('click',()=>get('previewHeading').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'}));

get('downloadGraphic').addEventListener('click',async()=>{
  validateCounter();if(!form.reportValidity()||(!image&&!['clean-glass','photo-editorial','prism'].includes(readState().style))||exporting)return;
  exporting=true;get('downloadGraphic').disabled=true;status('Preparing PNG…');
  try{
    await loadGraphicFont(readState().font,readState().style==='clean-glass');await document.fonts?.ready;render();const filename=graphicFilename(readState());
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw Error('The PNG could not be created. Try a smaller export size.');
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    status(`Downloaded ${canvas.width} × ${canvas.height} PNG.`);
  }catch(error){status(error.message||'The image could not be exported. Upload a saved copy of the image and try again.',true);}
  finally{exporting=false;scheduleRender();}
});

const dialog=get('databaseDialog');let pickerTarget='main',catalog=[],catalogPromise=null,filtered=[],selectedStorm=null,media=[],satelliteOnly=true,pickerVersion=0,clientPromise;
const databaseStatus=(text,error=false)=>{get('databaseStatus').textContent=text;get('databaseStatus').classList.toggle('error',error);};
async function databaseClient(){return clientPromise||=(import('./supabase.js').then(module=>module.supabase));}
async function loadCatalog(){
  if(!catalogPromise)catalogPromise=(async()=>{const cached=await loadPublicCatalog('cyclones');if(cached)return cached;const [{loadCyclones},client]=await Promise.all([import('./cyclones.js'),databaseClient()]);return loadCyclones(client,false);})().catch(error=>{catalogPromise=null;throw error;});
  return catalogPromise;
}
function renderStorms(){
  const terms=get('stormSearch').value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  filtered=catalog.filter(row=>terms.every(term=>`${row.name} ${cycloneYear(row)}`.toLowerCase().includes(term))).sort((a,b)=>b.year-a.year||a.name.localeCompare(b.name));
  get('stormResults').replaceChildren();
  for(const row of filtered){
    const button=document.createElement('button');button.type='button';button.className='storm-result';
    if(row.cover_image){const img=document.createElement('img');img.src=cachedPublicMediaUrl(row.cover_image);img.alt='';img.loading='lazy';button.append(img);}
    const text=document.createElement('span'),name=document.createElement('strong'),detail=document.createElement('small');name.textContent=row.name;detail.textContent=`${cycloneYear(row)} · ${cycloneWindLabel(row)} · ${cycloneIntensityLabel(row,'lowest_pressure_mb','mbar')}`;text.append(name,detail);button.append(text);button.addEventListener('click',()=>selectStorm(row));get('stormResults').append(button);
  }
  databaseStatus(filtered.length?`${filtered.length} tropical cyclone${filtered.length===1?'':'s'}`:'No matching tropical cyclones.');
}
function showStorms(){pickerVersion++;selectedStorm=null;get('mediaPicker').hidden=true;get('stormResults').hidden=false;get('databaseHeading').textContent='Choose a tropical cyclone';get('stormSearch').disabled=false;renderStorms();}
async function openDatabase(target='main'){
  pickerTarget=target;scheduleRender();dialog.showModal();get('mediaPicker').hidden=true;get('stormResults').hidden=false;get('stormResults').replaceChildren();get('databaseHeading').textContent='Choose a tropical cyclone';get('stormSearch').disabled=false;databaseStatus('Loading tropical cyclones…');
  try{catalog=await loadCatalog();if(dialog.open){renderStorms();get('stormSearch').focus();}}catch(error){databaseStatus('The database could not be loaded. Try again, or choose an image from your computer.',true);}
}
get('databaseButton').addEventListener('click',()=>openDatabase('main'));get('insetDatabaseButton').addEventListener('click',()=>openDatabase('inset'));get('closeDatabase').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>pickerVersion++);
dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
get('backToStorms').addEventListener('click',showStorms);get('stormSearch').addEventListener('input',renderStorms);
get('stormSearch').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();if(filtered.length)selectStorm(filtered[0]);}});

async function selectStorm(row){
  const run=++pickerVersion;selectedStorm=row;media=[];get('stormResults').hidden=true;get('mediaPicker').hidden=false;get('mediaResults').replaceChildren();get('stormSearch').disabled=true;get('databaseHeading').textContent=`${row.name} (${cycloneYear(row)})`;databaseStatus('Loading images…');
  get('pickerEstimateSource').value=get('estimateSource').value;
  try{
    const client=await databaseClient(),rows=[];
    for(let start=0;;start+=1000){const {data,error}=await client.from('cyclone_uploads').select('id,file_url,filename,mime_type,category').eq('cyclone_id',row.id).eq('status','approved').order('created_at',{ascending:false}).range(start,start+999);if(error)throw error;rows.push(...(data||[]));if(!data||data.length<1000)break;}
    if(run!==pickerVersion||!dialog.open)return;
    media=rows.filter(row=>/^image\//i.test(row.mime_type||'')||/\.(?:jpe?g|png|webp|gif|avif|bmp|tiff?)(?:[?#]|$)/i.test(row.file_url||''));
    if(!media.length&&row.cover_image)media=[{id:'cover',file_url:row.cover_image,filename:'Cover image',category:'photos'}];
    satelliteOnly=media.some(row=>row.category==='satellite');renderMedia();
  }catch(error){if(run===pickerVersion)databaseStatus('Images could not be loaded. Choose another cyclone or upload a saved image.',true);}
}
function useStormDetails(row){
  const same=appliedStorm?.id===row.id;
  appliedStorm=row;
  const official=graphicEstimateValues(row,'official'),owner=graphicEstimateValues(row,'owner');
  writeFields({...(same?{}:graphicStormDetails(row)),...graphicEstimateValues(row,get('estimateSource').value),officialWind:official.wind,officialPressure:official.pressure,ownerWind:owner.wind,ownerPressure:owner.pressure,...(same?{}:{note:'',peak:1,total:1})});
}
function renderMedia(){
  get('satelliteFilter').classList.toggle('active',satelliteOnly);get('allImagesFilter').classList.toggle('active',!satelliteOnly);get('satelliteFilter').setAttribute('aria-pressed',String(satelliteOnly));get('allImagesFilter').setAttribute('aria-pressed',String(!satelliteOnly));
  const visible=media.filter(row=>!satelliteOnly||row.category==='satellite');get('mediaResults').replaceChildren();
  databaseStatus(visible.length?`Choose an image · ${visible.length} available`:'No satellite imagery in this cyclone. Choose All images.');
  for(const row of visible){
    const button=document.createElement('button');button.type='button';button.className='media-result';button.setAttribute('aria-label',`Use ${row.filename||'image'}`);
    const img=document.createElement('img');img.src=cachedPublicMediaUrl(row.file_url);img.alt='';img.loading='lazy';const name=document.createElement('span');name.textContent=row.filename||'Image';button.append(img,name);
    button.addEventListener('click',async()=>{const run=pickerVersion;databaseStatus('Opening image…');const loaded=pickerTarget==='inset'?await setInsetImage(row.file_url,row.filename||'Database image',{allowed:()=>dialog.open&&run===pickerVersion}):await setImage(row.file_url,row.filename||'Database image',{allowed:()=>dialog.open&&run===pickerVersion,onLoaded:()=>useStormDetails(selectedStorm)});if(loaded)dialog.close();else if(dialog.open)databaseStatus('That image could not be opened. Try another image.',true);});get('mediaResults').append(button);
  }
}
get('satelliteFilter').addEventListener('click',()=>{satelliteOnly=true;renderMedia();});get('allImagesFilter').addEventListener('click',()=>{satelliteOnly=false;renderMedia();});
const requestedStyle=new URLSearchParams(location.search).get('style');
if(comparisonGraphicStyle(requestedStyle)||['satellite-cover','clean-glass','photo-editorial','prism'].includes(requestedStyle)){get('slideStyle').value=requestedStyle;activeStyle=requestedStyle;writeFields(styleAppearance[requestedStyle]);}
prepareGraphicFont();
document.fonts?.ready.then(scheduleRender);document.fonts?.addEventListener('loadingdone',scheduleRender);
render();
if(new URLSearchParams(location.search).has('archiveImage')){
  const {loadArchiveGraphic}=await import('./satellite-archive-transfer.js');
  await loadArchiveGraphic({loadImage:setImage,applyStorm:useStormDetails,say:status});
}else setImage('./media-archive/8da62f50b3e1bcf5af12bddca189783f495159d302ee715371613a13cd1b66ed.jpg','Polo example image',{onLoaded:()=>{frame.y=70;}});
}
window.addEventListener('utwx:generator-access',event=>{if(event.detail.allowed)initializeAuthorizedCycloneGenerator();});
if(await waitForGeneratorAccess())initializeAuthorizedCycloneGenerator();
