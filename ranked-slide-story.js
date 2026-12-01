// A one-record slide with a scoreboard header, photos, and explanation below.
const SCORE_FONT = '"Ranked Scoreboard", "Barlow Condensed", Impact, "Arial Narrow", sans-serif';
const LABEL_SIZE = 22;
const LEGEND_DATE_SIZE = 28;
let scoreFontPromise;
const DEFAULT_COLORS = {header:'#193b30',accent:'#b16442',estimate:'#e9e3cd'};
const MEDAL_COLORS = {
  1:{header:'#c9a64e',accent:'#8e6b24',estimate:'#f3e8c5'},
  2:{header:'#b5bec8',accent:'#697887',estimate:'#e8edf1'},
  3:{header:'#b47b53',accent:'#754b31',estimate:'#efdfce'}
};

function hexColor(value,fallback) {
  return /^#[a-f\d]{6}$/i.test(String(value || '')) ? String(value).toLowerCase() : fallback;
}

function mixColor(a,b,amount) {
  return '#'+[1,3,5].map(index=>Math.round(parseInt(a.slice(index,index+2),16)*(1-amount)+parseInt(b.slice(index,index+2),16)*amount).toString(16).padStart(2,'0')).join('');
}

function luminance(color) {
  const channels=[1,3,5].map(index=>parseInt(color.slice(index,index+2),16)/255).map(channel=>channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4);
  return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
}

function contrastingInk(color) {
  const background=luminance(color);
  const contrast=ink=>{const foreground=luminance(ink);return (Math.max(background,foreground)+.05)/(Math.min(background,foreground)+.05);};
  const ink=contrast('#122219')>=contrast('#f0ebd9')?'#122219':'#f0ebd9';
  if (contrast(ink)>=4.5) return ink;
  return contrast('#000000')>=contrast('#ffffff')?'#000000':'#ffffff';
}

export function scorebugPalette(rank,colors={}) {
  const base=MEDAL_COLORS[Number(rank)] || Object.fromEntries(Object.entries(DEFAULT_COLORS).map(([key,fallback])=>[key,hexColor(colors?.[key],fallback)]));
  const ink=contrastingInk(base.header),badge=mixColor(base.header,ink,ink==='#122219'?.1:.05);
  return {...base,ink,muted:mixColor(base.header,ink,.86),badge,badgeInk:contrastingInk(badge),estimateInk:contrastingInk(base.estimate)};
}

export function loadStoryFonts() {
  if (!globalThis.document?.fonts || !globalThis.FontFace) return Promise.resolve();
  if (!scoreFontPromise) {
    const url = new URL('./assets/fonts/BarlowCondensed-Bold.ttf',import.meta.url);
    const face = new FontFace('Ranked Scoreboard',`url("${url.href}")`,{weight:'700',style:'normal'});
    scoreFontPromise = face.load().then(loaded=>document.fonts.add(loaded)).catch(error=>{
      console.warn('The scoreboard font could not load; using the condensed fallback.',error);
    });
  }
  return scoreFontPromise;
}

export function photoExplanationLayout(photoCount = 1, size = 1160, explanation = '') {
  const unit = size / 1160;
  const box = (x, y, width, height) => ({x:x*unit,y:y*unit,width:width*unit,height:height*unit});
  const count = Math.max(1, Math.min(4, Math.trunc(photoCount) || 1));
  const paragraphs = String(explanation).trim().split(/\n\s*\n/).filter(Boolean);
  const estimatedLines = paragraphs.reduce((total,paragraph)=>total+Math.ceil(paragraph.length/72),0)+Math.max(0,paragraphs.length-1)*.7;
  const textHeight = Math.min(336,Math.max(176,Math.ceil(estimatedLines*38)));
  const photoHeight = 844-textHeight;
  const photos = box(64,208,1032,photoHeight), gap = 16*unit;
  let frames;
  if (count === 1) frames = [photos];
  else if (count === 2) {
    const width = (photos.width-gap)/2;
    frames = [box(64,208,width/unit,photoHeight),box(64+(width+gap)/unit,208,width/unit,photoHeight)];
  } else if (count === 3) {
    const mainWidth = 680*unit, smallWidth = photos.width-mainWidth-gap, height = (photos.height-gap)/2;
    frames = [box(64,208,680,photoHeight),box(760,208,smallWidth/unit,height/unit),box(760,208+(height+gap)/unit,smallWidth/unit,height/unit)];
  } else {
    const mainWidth = 680*unit, smallWidth = photos.width-mainWidth-gap, height = (photos.height-gap*2)/3;
    frames = [box(64,208,680,photoHeight),...Array.from({length:3},(_,index)=>box(760,208+index*(height+gap)/unit,smallWidth/unit,height/unit))];
  }
  const textY = 208+photoHeight+44;
  const side = count>=3 ? frames[1] : box(760,208,336,photoHeight);
  return {size,frames,notes:box(48,textY-16,1064,textHeight+32),text:box(64,textY,1032,textHeight),estimate:{x:side.x,y:40*unit,width:side.width,height:148*unit}};
}

function paragraphLines(ctx, text, width) {
  const lines = [];
  for (const paragraph of String(text || '').trim().split(/\n\s*\n/)) {
    if (lines.length) lines.push('');
    let line = '';
    for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
      if (line && ctx.measureText(line+' '+word).width > width) { lines.push(line); line = ''; }
      // Break long URLs and unspaced words without crossing the text panel.
      if (ctx.measureText(word).width > width) {
        if (line) { lines.push(line); line = ''; }
        for (const character of word) {
          if (line && ctx.measureText(line+character).width > width) { lines.push(line); line = ''; }
          line += character;
        }
      } else line += (line ? ' ' : '')+word;
    }
    if (line) lines.push(line);
  }
  return lines;
}

export function fitExplanation(ctx, text, box, {fontFamily='Inter, Arial, sans-serif',maxSize=28,minSize=18,weight=400,lineSpacing=1.4,paragraphSpacing=1} = {}) {
  let lines = [], size = maxSize, height = 0;
  for (; size >= minSize; size--) {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    lines = paragraphLines(ctx,text,box.width);
    height = lines.reduce((total,line)=>total+size*lineSpacing*(line ? 1 : paragraphSpacing),0);
    if (height <= box.height) break;
  }
  size = Math.max(minSize,size);
  const lineHeight = size*lineSpacing, offsets = [];
  let used = 0;
  for (const line of lines) { offsets.push(used); used += lineHeight*(line ? 1 : paragraphSpacing); }
  const limit = offsets.filter((offset,index)=>offset+lineHeight*(lines[index] ? 1 : paragraphSpacing)<=box.height).length;
  return {size,lineHeight,lines,offsets,overflow:used>box.height,limit};
}

function rounded(ctx, box, radius) {
  ctx.beginPath();
  ctx.roundRect(box.x,box.y,box.width,box.height,radius);
}

function fitLine(ctx, text, maxWidth, family, maxSize, minSize, weight=700) {
  let size = maxSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size--;
  }
  ctx.font = `${weight} ${size}px ${family}`;
  return size;
}

function drawEstimate(ctx, value, label, box, unit, palette) {
  const family = SCORE_FONT, padding = 22*unit, width = box.width-padding*2;
  const heading = String(label || '').replace(/:\s*$/,'').trim().toUpperCase();
  ctx.fillStyle = palette.estimate; ctx.fillRect(box.x,box.y,box.width,box.height);
  ctx.textAlign = 'left';
  if (heading) {
    fitLine(ctx,heading,width,family,LABEL_SIZE*unit,12*unit,700);
    ctx.fillStyle = palette.estimateInk; ctx.fillText(heading,box.x+padding,box.y+13*unit,width);
  }
  const parts = String(value).match(/^(.+?)\s+(MPH|KT|KTS|KNOTS|KM\/H|KMH|M\/S)$/i);
  const number = parts ? parts[1] : String(value), units = parts ? parts[2] : '';
  ctx.font = `700 ${LABEL_SIZE*unit}px ${family}`;
  const unitWidth = units ? ctx.measureText(units).width+12*unit : 0;
  const fontSize = fitLine(ctx,number,width-unitWidth,family,102*unit,25*unit,700);
  const numberWidth = Math.min(ctx.measureText(number).width,width-unitWidth);
  const baseline = box.y+126*unit;
  ctx.textBaseline = 'alphabetic'; ctx.fillStyle = palette.estimateInk;
  ctx.fillText(number,box.x+padding,baseline,width-unitWidth);
  if (units) {
    ctx.font = `700 ${LABEL_SIZE*unit}px ${family}`; ctx.fillStyle = palette.estimateInk;
    ctx.fillText(units,box.x+padding+numberWidth+12*unit,baseline-4*unit);
  }
  ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  return fontSize;
}

function drawRankMarker(ctx, rank, unit, palette) {
  const points = [[88,50],[176,50],[186,62],[186,139],[132,182],[78,139],[78,62]];
  ctx.beginPath();
  points.forEach(([x,y],index)=>index ? ctx.lineTo(x*unit,y*unit) : ctx.moveTo(x*unit,y*unit));
  ctx.closePath(); ctx.fillStyle = palette.badge; ctx.fill();
  ctx.strokeStyle = palette.ink; ctx.lineWidth = 2*unit; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = palette.badgeInk;
  ctx.font = `700 ${LABEL_SIZE*unit}px ${SCORE_FONT}`; ctx.fillText('NO.',132*unit,64*unit);
  fitLine(ctx,String(rank),84*unit,SCORE_FONT,69*unit,34*unit,700);
  ctx.textBaseline = 'alphabetic'; ctx.fillText(String(rank),132*unit,143*unit,84*unit);
  ctx.textBaseline = 'top'; ctx.textAlign = 'left';
}

export function drawPhotoExplanationSlide(canvas, details, drawImage) {
  const size = canvas.width, unit = size/1160;
  const images = (details.images || []).filter(info=>info?.img).slice(0,4);
  const layout = photoExplanationLayout(images.length,size,details.explanation), ctx = canvas.getContext('2d');
  const family = SCORE_FONT;
  const palette = scorebugPalette(details.rank,details.colors);
  const fit = fitExplanation(ctx,details.explanation,layout.text,{maxSize:27*unit,minSize:18*unit,lineSpacing:1.4,paragraphSpacing:.7});
  // Do not silently omit explanation text from a downloaded slide.
  if (fit.overflow && canvas.id !== 'main-canvas') throw Error(`The explanation for #${details.rank} is too long to fit. Shorten it before exporting.`);
  ctx.save();
  ctx.clearRect(0,0,size,size);
  ctx.fillStyle = '#101010'; ctx.fillRect(0,0,size,size);
  ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  const headerRight = layout.estimate.x-16*unit;
  const headerWidth = details.estimate ? headerRight-64*unit : 1032*unit;
  ctx.fillStyle = palette.header; ctx.fillRect(64*unit,40*unit,headerWidth,148*unit);
  drawRankMarker(ctx,details.rank,unit,palette);

  const titleBox = {width:details.estimate ? headerRight-234*unit : 862*unit,height:78*unit};
  const title = fitExplanation(ctx,String(details.title || '').toUpperCase(),titleBox,{fontFamily:family,maxSize:59*unit,minSize:24*unit,weight:700,lineSpacing:1});
  const metaY = 159*unit;
  const rating = String(details.rating || '').toUpperCase(), date = String(details.date || '').toUpperCase();
  ctx.font = `700 ${LABEL_SIZE*unit}px ${family}`;
  const dateTop = metaY-(ctx.measureText(date).actualBoundingBoxAscent ?? 0);
  ctx.fillStyle = palette.ink; ctx.font = `700 ${title.size}px ${family}`;
  ctx.textBaseline = 'alphabetic';
  const titleLines = title.lines.slice(0,2), metrics = titleLines.map(line=>ctx.measureText(line));
  const titleTop = Math.min(0,...metrics.map((metric,index)=>title.offsets[index]-(metric.actualBoundingBoxAscent ?? title.size*.8)));
  const titleBottom = Math.max(0,...metrics.map((metric,index)=>title.offsets[index]+(metric.actualBoundingBoxDescent ?? title.size*.2)));
  const titleBaseline = (40*unit+dateTop-(titleBottom-titleTop))/2-titleTop;
  titleLines.forEach((line,index)=>ctx.fillText(line,210*unit,titleBaseline+title.offsets[index],titleBox.width));
  ctx.textBaseline = 'top'; ctx.font = `700 ${LABEL_SIZE*unit}px ${family}`;
  const ratingWidth = Math.min(ctx.measureText(rating).width,titleBox.width*.35);
  const dateMaxWidth = Math.max(80*unit,titleBox.width-(rating ? ratingWidth+28*unit : 0));
  ctx.fillStyle = palette.muted;
  ctx.fillText(date,210*unit,metaY,dateMaxWidth);
  if (rating) {
    ctx.textAlign = 'right'; ctx.fillStyle = palette.ink;
    ctx.fillText(rating,210*unit+titleBox.width,metaY,ratingWidth);
    ctx.textAlign = 'left';
  }
  if (details.estimate) {
    drawEstimate(ctx,details.estimate,details.estimateLabel,layout.estimate,unit,palette);
  }
  ctx.fillStyle = palette.accent; ctx.fillRect(64*unit,188*unit,headerWidth,4*unit);
  if (details.estimate) {
    ctx.fillRect(headerRight-4*unit,40*unit,4*unit,148*unit);
    ctx.fillRect(layout.estimate.x,40*unit,4*unit,148*unit);
    ctx.fillRect(layout.estimate.x,188*unit,layout.estimate.width,4*unit);
  }

  layout.frames.forEach((box,index)=>{
    ctx.save(); rounded(ctx,box,details.roundPhotos ? 16*unit : 0); ctx.clip();
    drawImage(ctx,images[index] || null,box.x,box.y,box.width,box.height);
    ctx.restore();
  });
  ctx.font = `400 ${fit.size}px Inter, Arial, sans-serif`; ctx.fillStyle = '#d0d0d0';
  fit.lines.slice(0,fit.limit).forEach((line,index)=>ctx.fillText(line,layout.text.x,layout.text.y+fit.offsets[index]));
  ctx.restore();
  return fit;
}

export function legendLayout(size=1160) {
  const unit=size/1160;
  const box=(x,y,width,height)=>({x:x*unit,y:y*unit,width:width*unit,height:height*unit});
  return {frame:box(54,250,1052,750),photo:box(72,268,1016,714),insetFrame:box(772,722,304,252),inset:box(782,732,284,232)};
}

function legendGold(ctx,top,bottom,onLight=false) {
  const gold=ctx.createLinearGradient(0,top,0,bottom);
  const colors=onLight?['#9d701e','#6c4b14','#a67b2b','#50350c','#916522','#72501a']:['#fff0b9','#dfbd70','#fff3c5','#af8039','#dfba65','#f6dfa1'];
  [0,.28,.5,.56,.8,1].forEach((at,index)=>gold.addColorStop(at,colors[index]));
  return gold;
}

export function normalizeLegendBackground(value={}) {
  const number=(input,fallback,min,max)=>Number.isFinite(Number(input))?Math.max(min,Math.min(max,Number(input))):fallback;
  return {mode:['ink','solid','photo'].includes(value?.mode)?value.mode:'ink',color:hexColor(value?.color,'#080b11'),blur:number(value?.blur,22,12,80),dim:number(value?.dim,38,15,75)};
}

export function legendHeaderLayout(ctx,details,unit,rankTop,rankBottom) {
  const x=316*unit,width=780*unit,family=SCORE_FONT,dateFamily='Georgia, "Times New Roman", serif';
  const date=String(details.date || ''),rating=String(details.rating || '').toUpperCase();
  ctx.textBaseline='alphabetic';
  let title,nameWidth,ratingMetrics,ratingGap;
  for(let size=72*unit;size>=22*unit;size-=unit){
    ctx.font=`700 ${size}px ${family}`;
    ratingMetrics=ctx.measureText(rating);ratingGap=rating?ctx.measureText(' ').width:0;
    nameWidth=width-(rating?ratingMetrics.width+ratingGap:0);
    title=fitExplanation(ctx,String(details.title || 'Unnamed tornado'),{width:nameWidth,height:92*unit},{fontFamily:family,maxSize:size,minSize:size,weight:700,lineSpacing:1.12});
    if(!title.overflow&&title.lines.length<=2)break;
  }
  if(title.overflow||title.lines.length>2)throw Error(`The name for #${details.rank} is too long to fit. Shorten it before exporting.`);
  ctx.textBaseline='alphabetic';ctx.font=`700 ${title.size}px ${family}`;
  const metrics=title.lines.map(line=>ctx.measureText(line));
  const last=title.lines.length-1,lastOffset=title.offsets[last];
  const top=Math.min(...metrics.map((m,i)=>title.offsets[i]-(m.actualBoundingBoxAscent ?? title.size*.8)),rating?lastOffset-(ratingMetrics.actualBoundingBoxAscent ?? title.size*.8):Infinity);
  const bottom=Math.max(...metrics.map((m,i)=>title.offsets[i]+(m.actualBoundingBoxDescent ?? title.size*.2)),rating?lastOffset+(ratingMetrics.actualBoundingBoxDescent ?? title.size*.2):-Infinity);
  ctx.font=`italic ${LEGEND_DATE_SIZE*unit}px ${dateFamily}`;const dateMetrics=ctx.measureText(date);
  const metaAscent=date?(dateMetrics.actualBoundingBoxAscent ?? LEGEND_DATE_SIZE*unit*.8):0;
  const metaDescent=date?(dateMetrics.actualBoundingBoxDescent ?? LEGEND_DATE_SIZE*unit*.2):0;
  const gap=date?18*unit:0,height=bottom-top+gap+metaAscent+metaDescent;
  const blockTop=rankTop+(rankBottom-rankTop-height)/2;
  return {x,width,nameWidth,family,dateFamily,title,date,rating,ratingX:x+Math.min(metrics[last].width,nameWidth)+ratingGap,ratingBaseline:blockTop-top+lastOffset,nameBaseline:blockTop-top,nameTop:blockTop,nameBottom:blockTop+bottom-top,metaBaseline:blockTop+bottom-top+gap+metaAscent,metaTop:blockTop+bottom-top+gap,metaBottom:blockTop+height,dateMaxWidth:width};
}

function legendFrame(ctx,box,unit,inset=false) {
  ctx.save();
  ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowBlur=(inset?26:38)*unit;ctx.shadowOffsetY=(inset?12:24)*unit;
  rounded(ctx,box,2*unit);ctx.fillStyle='#101116';ctx.fill();
  ctx.shadowColor='transparent';ctx.lineWidth=1.4*unit;ctx.strokeStyle='#b49150';ctx.stroke();
  const gap=(inset?5:8)*unit;
  rounded(ctx,{x:box.x+gap,y:box.y+gap,width:box.width-gap*2,height:box.height-gap*2},unit);
  ctx.lineWidth=unit;ctx.strokeStyle='#e1c88c';ctx.stroke();ctx.restore();
}

export function drawLegendSlide(canvas,details,drawImage) {
  const size=canvas.width,unit=size/1160,ctx=canvas.getContext('2d'),layout=legendLayout(size);
  const accent=hexColor(details.ratingColor,'#a188fc'),background=normalizeLegendBackground(details.background);
  const onLight=!(background.mode==='photo'&&details.images?.[0]?.img)&&contrastingInk(background.color)!=='#f0ebd9'&&contrastingInk(background.color)!=='#ffffff';
  const ivory=onLight?contrastingInk(background.color):'#fff6e2';
  ctx.save();ctx.clearRect(0,0,size,size);ctx.filter='none';ctx.fillStyle=background.color;ctx.fillRect(0,0,size,size);
  if(background.mode==='photo'&&details.images?.[0]?.img){
    const pad=Math.max(150*unit,background.blur*unit*4);
    ctx.save();ctx.filter=`blur(${background.blur*unit}px) saturate(.82) brightness(1.12)`;
    drawImage(ctx,{img:details.images[0].img},-pad,-pad*.85,size+pad*2,size+pad*1.7);
    ctx.restore();ctx.filter='none';
    const dim=background.dim/100,centerShade=ctx.createRadialGradient(size*.5,size*.48,0,size*.5,size*.48,size*.76);
    centerShade.addColorStop(0,`rgba(5,8,13,${dim*.22})`);centerShade.addColorStop(.4,`rgba(5,8,13,${dim*.5})`);centerShade.addColorStop(1,`rgba(5,8,13,${Math.min(.9,dim+.14)})`);
    ctx.fillStyle=centerShade;ctx.fillRect(0,0,size,size);
    const shade=ctx.createLinearGradient(0,0,0,size);
    shade.addColorStop(0,'rgba(5,8,13,.44)');shade.addColorStop(.3,'rgba(5,8,13,0)');shade.addColorStop(.78,'rgba(5,8,13,0)');shade.addColorStop(1,'rgba(5,8,13,.36)');
    ctx.fillStyle=shade;ctx.fillRect(0,0,size,size);
    const titleShade=ctx.createLinearGradient(0,0,0,250*unit);
    titleShade.addColorStop(0,'rgba(3,5,9,.56)');titleShade.addColorStop(.7,'rgba(3,5,9,.56)');titleShade.addColorStop(1,'rgba(3,5,9,0)');
    ctx.fillStyle=titleShade;ctx.fillRect(0,0,size,250*unit);
  }else if(background.mode==='ink'){
    const glow=ctx.createRadialGradient(size*.7,size*.45,0,size*.7,size*.45,size*.8);
    glow.addColorStop(0,accent+'22');glow.addColorStop(1,accent+'00');ctx.fillStyle=glow;ctx.fillRect(0,0,size,size);
  }
  let seed=2166136261;
  for(const char of `${details.rank}|${details.title}|${details.date}`)seed=Math.imul(seed^char.charCodeAt(0),16777619);
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  ctx.fillStyle='#ffffff';ctx.globalAlpha=.025;
  for(let index=0;index<9000;index++)ctx.fillRect(Math.floor(random()*size),Math.floor(random()*size),unit,unit);
  ctx.globalAlpha=1;ctx.textAlign='left';ctx.textBaseline='alphabetic';

  const baseline=210*unit,rank=String(details.rank || '—');
  const rankSize=fitLine(ctx,rank,166*unit,SCORE_FONT,188*unit,106*unit);
  const rankMetrics=ctx.measureText(rank),rankTop=baseline-(rankMetrics.actualBoundingBoxAscent ?? rankSize*.72);
  const rankBottom=baseline+(rankMetrics.actualBoundingBoxDescent ?? 0);
  ctx.fillStyle=legendGold(ctx,rankTop,rankBottom,onLight);ctx.fillText(rank,96*unit,baseline,166*unit);
  ctx.font=`700 ${36*unit}px ${SCORE_FONT}`;ctx.fillStyle='#dfc27e';ctx.fillText('#',62*unit,rankTop+33*unit);
  ctx.fillStyle='#bd9956';ctx.fillRect(286*unit,rankTop,unit,rankBottom-rankTop);

  const header=legendHeaderLayout(ctx,details,unit,rankTop,rankBottom);
  ctx.save();
  if(!onLight){ctx.shadowColor='rgba(0,0,0,.95)';ctx.shadowBlur=6*unit;ctx.shadowOffsetY=3*unit;}
  ctx.strokeStyle=onLight?'rgba(255,255,255,.55)':'rgba(0,0,0,.8)';ctx.lineWidth=1.8*unit;ctx.lineJoin='round';
  ctx.font=`700 ${header.title.size}px ${header.family}`;ctx.fillStyle=ivory;
  header.title.lines.forEach((line,index)=>{
    const y=header.nameBaseline+header.title.offsets[index];
    ctx.strokeText(line,header.x,y,header.nameWidth);ctx.fillText(line,header.x,y,header.nameWidth);
  });
  if(header.rating){
    ctx.fillStyle=accent;
    ctx.strokeText(header.rating,header.ratingX,header.ratingBaseline);
    ctx.fillText(header.rating,header.ratingX,header.ratingBaseline);
  }
  ctx.restore();
  ctx.font=`italic ${LEGEND_DATE_SIZE*unit}px ${header.dateFamily}`;ctx.fillStyle=onLight?mixColor(background.color,ivory,.8):'#ddd4c5';
  ctx.fillText(header.date,header.x,header.metaBaseline,header.dateMaxWidth);

  legendFrame(ctx,layout.frame,unit);
  const photo=layout.photo;
  ctx.save();rounded(ctx,photo,details.roundPhotos?16*unit:0);ctx.clip();
  drawImage(ctx,details.images?.[0] || null,photo.x,photo.y,photo.width,photo.height);
  const vignette=ctx.createRadialGradient(photo.x+photo.width*.48,photo.y+photo.height*.45,photo.width*.12,photo.x+photo.width*.5,photo.y+photo.height*.5,photo.width*.7);
  vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(.65,'rgba(0,0,0,.03)');vignette.addColorStop(1,'rgba(0,0,0,.48)');
  ctx.fillStyle=vignette;ctx.fillRect(photo.x,photo.y,photo.width,photo.height);
  const centerLight=ctx.createRadialGradient(photo.x+photo.width*.5,photo.y+photo.height*.47,0,photo.x+photo.width*.5,photo.y+photo.height*.47,photo.width*.62);
  centerLight.addColorStop(0,'rgba(255,248,230,.08)');centerLight.addColorStop(.55,'rgba(255,248,230,.03)');centerLight.addColorStop(1,'rgba(255,248,230,0)');
  ctx.fillStyle=centerLight;ctx.fillRect(photo.x,photo.y,photo.width,photo.height);
  const topLight=ctx.createLinearGradient(0,photo.y,0,photo.y+photo.height*.35);
  topLight.addColorStop(0,'rgba(255,246,218,.07)');topLight.addColorStop(1,'rgba(255,246,218,0)');
  ctx.fillStyle=topLight;ctx.fillRect(photo.x,photo.y,photo.width,photo.height);ctx.restore();
  if(details.images?.[1]?.img){
    legendFrame(ctx,layout.insetFrame,unit,true);
    const inset=layout.inset;ctx.save();rounded(ctx,inset,2*unit);ctx.clip();
    drawImage(ctx,details.images[1],inset.x,inset.y,inset.width,inset.height);ctx.restore();
  }
  if(details.estimate){
    ctx.fillStyle='#887144';ctx.fillRect(64*unit,1038*unit,1032*unit,unit);
    ctx.font=`500 ${26*unit}px Arial, sans-serif`;ctx.fillStyle=onLight?'#65502d':'#dcc9a2';ctx.textBaseline='middle';
    ctx.fillText(String(details.estimateLabel || 'Estimate:').replace(/:\s*$/,'').toUpperCase(),64*unit,1094*unit,320*unit);
    ctx.textBaseline='alphabetic';
    fitLine(ctx,String(details.estimate),676*unit,SCORE_FONT,88*unit,34*unit);
    ctx.fillStyle=legendGold(ctx,1056*unit,1124*unit,onLight);ctx.textAlign='right';
    ctx.fillText(String(details.estimate),1096*unit,1124*unit,676*unit);
  }
  ctx.restore();
  return {...layout,header};
}
