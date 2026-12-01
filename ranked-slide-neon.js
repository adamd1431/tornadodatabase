(function (root) {
  'use strict';
  const PALETTE = {indigo:'#1a0b3d',violet:'#6b2fd6',pink:'#ff2e93',coral:'#ff6b6b',orange:'#ff9a3c',gold:'#ffc857',teal:'#2ee6d6'};
  const VERSION = 'neon-6';
  const clamp = (value,min,max) => Math.max(min,Math.min(max,value));

  function neonSunsetLayout(size = 1160) {
    const u=size/1160,box=(x,y,width,height)=>({x:x*u,y:y*u,width:width*u,height:height*u});
    return {size,u,header:box(40,36,1080,196),photo:box(62,264,1036,704),footer:box(40,1004,1080,112)};
  }

  function rounded(ctx,box,radius) {
    ctx.beginPath();ctx.roundRect(box.x,box.y,box.width,box.height,Math.max(0,radius));
  }

  function gradient(ctx,x,y,w,h,stops) {
    const fill=ctx.createLinearGradient(x,y,x+w,y+h);
    stops.forEach(([offset,color])=>fill.addColorStop(offset,color));return fill;
  }

  function seededRandom(seed) {
    let state=seed>>>0;
    return ()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
  }

  function makeCanvas(options,width,height) {
    if(options.createCanvas)return options.createCanvas(Math.ceil(width),Math.ceil(height));
    const canvas=document.createElement('canvas');canvas.width=Math.ceil(width);canvas.height=Math.ceil(height);return canvas;
  }

  function easedStops(stops) {
    const result=[];
    for(let index=0;index<stops.length-1;index++){
      const [from,a]=stops[index],[to,b]=stops[index+1];
      for(let step=0;step<8;step++){
        const t=step/8,ease=t*t*(3-2*t);
        const color='#'+[1,3,5].map(channel=>Math.round(parseInt(a.slice(channel,channel+2),16)*(1-ease)+parseInt(b.slice(channel,channel+2),16)*ease).toString(16).padStart(2,'0')).join('');
        result.push([from+(to-from)*t,color]);
      }
    }
    result.push(stops.at(-1));return result;
  }

  function drawNeonFilmGrain(ctx,size,options,opacity=.45) {
    const noise=makeCanvas(options,size,size),layer=noise.getContext('2d'),pixels=layer.createImageData(size,size),random=seededRandom(0x61a63b27);
    for(let index=0;index<pixels.data.length;index+=4){
      const tone=random()>.5?255:0;pixels.data[index]=tone;pixels.data[index+1]=tone;pixels.data[index+2]=tone;pixels.data[index+3]=Math.floor(random()*11);
    }
    layer.putImageData(pixels,0,0);ctx.save();ctx.globalAlpha=opacity;ctx.drawImage(noise,0,0);ctx.restore();
  }

  function drawNeonBackground(ctx,size,options={}) {
    ctx.fillStyle=gradient(ctx,0,0,0,size,easedStops([[0,'#6730a8'],[.12,'#d64aaa'],[.24,PALETTE.coral],[.34,'#bd357d'],[.58,'#692d9e'],[.82,'#492273'],[1,PALETTE.indigo]]));
    ctx.fillRect(0,0,size,size);
    drawNeonSunAndHorizon(ctx,size,options);
    drawNeonDepth(ctx,size);
    drawNeonPattern(ctx,size);
    drawNeonEdgeAccents(ctx,size);
    const shade=ctx.createRadialGradient(size*.5,size*.51,size*.25,size*.5,size*.51,size*.75);
    shade.addColorStop(0,'rgba(11,2,33,0)');shade.addColorStop(.65,'rgba(11,2,33,.02)');shade.addColorStop(1,'rgba(11,2,33,.28)');
    ctx.fillStyle=shade;ctx.fillRect(0,0,size,size);
    drawNeonFilmGrain(ctx,size,options);
  }

  function drawNeonSunAndHorizon(ctx,size,options={}) {
    const u=size/1160,cx=1030*u,cy=156*u,radius=265*u;
    ctx.save();
    const bloom=ctx.createRadialGradient(cx,cy,0,cx,cy,radius*1.45);
    bloom.addColorStop(0,'rgba(255,193,98,.4)');bloom.addColorStop(.63,'rgba(255,107,107,.18)');bloom.addColorStop(1,'rgba(255,46,147,0)');
    ctx.fillStyle=bloom;ctx.fillRect(0,0,size,size);
    const sun=makeCanvas(options,size,size),layer=sun.getContext('2d');
    layer.fillStyle=gradient(layer,0,cy-radius,0,radius*2,[[0,'#ffe7a2'],[.35,PALETTE.gold],[.72,PALETTE.orange],[1,PALETTE.pink]]);
    layer.beginPath();layer.arc(cx,cy,radius,0,Math.PI*2);layer.fill();
    layer.globalCompositeOperation='destination-out';
    for(let index=0,y=cy-radius*.3;y<cy+radius;y+=25*u,index++)layer.fillRect(cx-radius-2*u,y,radius*2+4*u,(2+index*1.05)*u);
    layer.globalCompositeOperation='source-over';layer.strokeStyle='rgba(255,240,184,.28)';layer.lineWidth=u;
    layer.beginPath();layer.arc(cx,cy,radius-u,0,Math.PI*2);layer.stroke();
    ctx.globalAlpha=.86;ctx.drawImage(sun,0,0);ctx.globalAlpha=1;
    ctx.filter=`blur(${14*u}px)`;ctx.fillStyle=gradient(ctx,0,140*u,0,240*u,[[0,'rgba(255,170,111,0)'],[.5,'rgba(255,187,144,.18)'],[1,'rgba(102,48,135,0)']]);ctx.fillRect(0,140*u,size,240*u);ctx.restore();
  }

  function drawNeonPattern(ctx,size) {
    const u=size/1160;ctx.save();ctx.lineWidth=u;
    ctx.strokeStyle=gradient(ctx,0,0,size,0,[[0,'rgba(255,230,209,.14)'],[.38,'rgba(255,230,209,.025)'],[.62,'rgba(255,230,209,.025)'],[1,'rgba(255,230,209,.14)']]);
    for(let x=-size;x<size*2;x+=46*u){
      ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+size,size);ctx.moveTo(x+size,0);ctx.lineTo(x,size);ctx.stroke();
    }
    // Widely spaced dots and grid lines remain crisp at the export resolution.
    for(let y=140;y<450;y+=18)for(let x=630;x<1150;x+=18){
      const distance=Math.hypot((x-840)/360,(y-490)/360),alpha=Math.max(0,(1-distance)*.055);
      if(!alpha)continue;ctx.fillStyle=`rgba(255,233,197,${alpha})`;ctx.beginPath();ctx.arc(x*u,y*u,1.2*u,0,Math.PI*2);ctx.fill();
    }
    const horizon=828*u;
    ctx.strokeStyle=gradient(ctx,0,horizon,0,size-horizon,[[0,'rgba(255,200,150,0)'],[1,'rgba(255,123,190,.2)']]);
    for(let x=-size;x<=size*2;x+=120*u){ctx.beginPath();ctx.moveTo(size*.5,horizon);ctx.lineTo(x,size);ctx.stroke();}
    for(let index=1;index<=10;index++){const y=horizon+(size-horizon)*(index/10)**2;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(size,y);ctx.stroke();}
    ctx.restore();
  }

  function drawNeonEdgeAccents(ctx,size) {
    const u=size/1160;ctx.save();ctx.scale(u,u);ctx.lineWidth=1;
    const facets=[[[1098,28],[1156,86],[1119,173],[1070,115]],[[1123,183],[1158,271],[1118,354],[1146,432]],[[2,355],[29,329],[10,419]],[[1097,979],[1158,930],[1134,1066],[1060,1100]],[[23,1050],[74,1113],[8,1142]]];
    for(const points of facets){
      ctx.beginPath();points.forEach(([x,y],index)=>index?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
      ctx.fillStyle='rgba(255,230,246,.065)';ctx.fill();ctx.strokeStyle='rgba(255,239,220,.42)';ctx.stroke();
      ctx.beginPath();ctx.moveTo(...points[0]);ctx.lineTo(...points[2]);ctx.stroke();
    }
    const stars=[[26,242,16,'#ffe2a4'],[1142,235,22,'#fff5e5'],[25,712,13,'#ffc0dc'],[1138,822,15,'#bafff4'],[1139,1126,21,'#fff3e2'],[56,24,9,'#ffde9c']];
    for(const [x,y,r,color] of stars){
      ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r*.22,y-r*.2);ctx.lineTo(x+r,y);ctx.lineTo(x+r*.22,y+r*.2);ctx.lineTo(x,y+r);ctx.lineTo(x-r*.22,y+r*.2);ctx.lineTo(x-r,y);ctx.lineTo(x-r*.22,y-r*.2);ctx.closePath();ctx.fill();
    }
    const random=seededRandom(0x34a168a);
    for(let index=0;index<32;index++){
      const x=index%2?8+random()*28:1128+random()*26,y=24+random()*1100,r=1+random()*1.4;
      ctx.fillStyle=index%3?'rgba(255,240,211,.85)':'rgba(185,255,241,.75)';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }

  function drawNeonPalm(ctx,x,y,height,flip=1) {
    ctx.save();ctx.translate(x,y);ctx.scale(flip,1);
    ctx.beginPath();ctx.moveTo(-6,0);ctx.bezierCurveTo(-20,-height*.35,34,-height*.7,24,-height);ctx.lineTo(32,-height);ctx.bezierCurveTo(30,-height*.58,-8,-height*.28,7,0);ctx.closePath();ctx.fill();
    ctx.translate(28,-height);
    for(const angle of [-2.8,-2.25,-1.65,-1.05,-.45,.15,.65]){
      ctx.save();ctx.rotate(angle);ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(45,-35,112,-24,165,20);ctx.bezierCurveTo(99,-8,43,-12,0,0);ctx.fill();
      for(let leaf=22;leaf<145;leaf+=14){ctx.beginPath();ctx.moveTo(leaf,-9);ctx.lineTo(leaf+34,25+(leaf/145)*13);ctx.lineTo(leaf+8,-4);ctx.closePath();ctx.fill();}ctx.restore();
    }
    ctx.restore();
  }

  function drawNeonDepth(ctx,size) {
    const u=size/1160,random=seededRandom(0x76a51c);ctx.save();ctx.scale(u,u);
    ctx.filter='blur(.7px)';ctx.fillStyle='rgba(19,7,44,.1)';
    for(let x=0;x<1160;){
      const width=18+random()*37,height=18+random()*80;
      ctx.beginPath();ctx.moveTo(x,842);ctx.lineTo(x,842-height);ctx.lineTo(x+width*.4,838-height);ctx.lineTo(x+width,842-height);ctx.lineTo(x+width,842);ctx.closePath();ctx.fill();x+=width+4+random()*12;
    }
    ctx.fillStyle='rgba(15,5,35,.14)';drawNeonPalm(ctx,24,958,440,1);drawNeonPalm(ctx,1144,966,386,-1);
    ctx.restore();
  }

  function drawNeonGlassPanel(ctx,x,y,w,h,radius,options={}) {
    const u=(options.size||1160)/1160,box={x,y,width:w,height:h},padding=Math.ceil(42*u);
    let backdrop;
    if(ctx.canvas){
      const sx=Math.max(0,Math.floor(x-padding)),sy=Math.max(0,Math.floor(y-padding));
      const sw=Math.min(ctx.canvas.width-sx,Math.ceil(w+padding*2)),sh=Math.min(ctx.canvas.height-sy,Math.ceil(h+padding*2));
      backdrop=makeCanvas(options,sw,sh);backdrop.getContext('2d').drawImage(ctx.canvas,sx,sy,sw,sh,0,0,sw,sh);
      backdrop={canvas:backdrop,x:sx,y:sy};
    }
    ctx.save();ctx.shadowColor='rgba(8,1,26,.55)';ctx.shadowBlur=26*u;ctx.shadowOffsetY=10*u;
    rounded(ctx,box,radius);ctx.fillStyle='rgba(12,3,29,.42)';ctx.fill();ctx.shadowColor='transparent';
    ctx.save();rounded(ctx,box,radius);ctx.clip();
    if(backdrop){ctx.filter=`blur(${18*u}px) saturate(1.15)`;ctx.drawImage(backdrop.canvas,backdrop.x,backdrop.y);ctx.filter='none';}
    ctx.fillStyle=options.footer?'rgba(25,8,45,.58)':'rgba(30,8,53,.48)';ctx.fillRect(x,y,w,h);
    ctx.fillStyle=gradient(ctx,x,y,w,h,[[0,`rgba(255,255,255,${options.footer ? .14 : .12})`],[.48,'rgba(255,255,255,.025)'],[1,'rgba(255,107,147,.04)']]);ctx.fillRect(x,y,w,h);
    ctx.fillStyle=gradient(ctx,x+w*.24,y,w*.4,h,[[0,'rgba(255,255,255,0)'],[.5,'rgba(255,255,255,.05)'],[1,'rgba(255,255,255,0)']]);
    ctx.beginPath();ctx.moveTo(x+w*.3,y);ctx.lineTo(x+w*.39,y);ctx.lineTo(x+w*.57,y+h);ctx.lineTo(x+w*.48,y+h);ctx.closePath();ctx.fill();
    ctx.fillStyle=gradient(ctx,x,y,w,0,[[0,'rgba(255,46,147,.64)'],[.65,'rgba(255,154,60,.62)'],[1,'rgba(255,200,87,.3)']]);ctx.fillRect(x,y+h-1.5*u,w,1.5*u);
    ctx.restore();
    rounded(ctx,box,radius);ctx.strokeStyle=gradient(ctx,x,y,w,h,[[0,'rgba(255,240,247,.55)'],[.45,'rgba(255,235,241,.22)'],[1,'rgba(255,220,239,.08)']]);ctx.lineWidth=u;ctx.stroke();
    rounded(ctx,{x:x+1.5*u,y:y+1.5*u,width:w-3*u,height:h-3*u},Math.max(0,radius-1.5*u));ctx.strokeStyle='rgba(7,1,24,.45)';ctx.stroke();
    if(options.footer){ctx.fillStyle=PALETTE.teal;ctx.globalAlpha=.75;ctx.fillRect(x+w-34*u,y+h-15*u,10*u,2*u);}
    ctx.restore();
  }

  function drawNeonPhotoFrame(ctx,box,radius,image,options) {
    const u=options.size/1160,pad=10*u,outer={x:box.x-pad,y:box.y-pad,width:box.width+pad*2,height:box.height+pad*2};
    ctx.save();ctx.shadowColor='rgba(255,46,147,.16)';ctx.shadowBlur=28*u;ctx.shadowOffsetY=8*u;
    rounded(ctx,outer,radius?radius+pad:0);ctx.fillStyle='rgba(19,8,39,.85)';ctx.fill();
    ctx.shadowColor='rgba(10,2,25,.55)';ctx.shadowBlur=20*u;ctx.shadowOffsetY=10*u;ctx.fill();
    ctx.shadowColor='transparent';ctx.lineWidth=2*u;
    ctx.fillStyle=gradient(ctx,outer.x,outer.y,outer.width,outer.height,[[0,'rgba(255,245,252,.17)'],[.5,'rgba(255,196,221,.055)'],[1,'rgba(255,221,164,.11)']]);ctx.fill();
    ctx.strokeStyle=gradient(ctx,outer.x,outer.y,outer.width,outer.height,[[0,'#ffe09a'],[.5,PALETTE.orange],[1,PALETTE.gold]]);ctx.stroke();
    rounded(ctx,{x:outer.x+4*u,y:outer.y+4*u,width:outer.width-8*u,height:outer.height-8*u},radius?radius+6*u:0);
    ctx.strokeStyle='rgba(255,46,147,.7)';ctx.lineWidth=u;ctx.stroke();
    ctx.save();rounded(ctx,box,radius);ctx.clip();
    ctx.filter='contrast(1.035) saturate(1.035) sepia(.035) brightness(1.015)';
    options.drawImage(ctx,image,box.x,box.y,box.width,box.height);ctx.filter='none';
    drawNeonPhotoGrade(ctx,box,u);ctx.restore();
    rounded(ctx,box,radius);ctx.lineWidth=u;ctx.strokeStyle='rgba(255,244,231,.65)';ctx.stroke();ctx.restore();
  }

  function drawNeonPhotoGrade(ctx,box,u) {
    ctx.save();ctx.globalCompositeOperation='screen';
    ctx.fillStyle=gradient(ctx,box.x,box.y+box.height,box.width*.72,-box.height*.7,[[0,'rgba(255,46,147,.045)'],[.43,'rgba(255,154,60,.025)'],[1,'rgba(255,154,60,0)']]);
    ctx.fillRect(box.x,box.y,box.width,box.height);ctx.globalCompositeOperation='source-over';
    const radius=Math.hypot(box.width,box.height)*.55;
    const vignette=ctx.createRadialGradient(box.x+box.width/2,box.y+box.height*.48,radius*.35,box.x+box.width/2,box.y+box.height*.48,radius);
    vignette.addColorStop(0,'rgba(7,2,16,0)');vignette.addColorStop(.75,'rgba(7,2,16,.02)');vignette.addColorStop(1,'rgba(7,2,16,.16)');
    ctx.fillStyle=vignette;ctx.fillRect(box.x,box.y,box.width,box.height);
    ctx.fillStyle=gradient(ctx,box.x,box.y,0,22*u,[[0,'rgba(6,1,18,.22)'],[1,'rgba(6,1,18,0)']]);ctx.fillRect(box.x,box.y,box.width,22*u);ctx.restore();
  }

  function drawNeonInsetPhoto(ctx,box,image,options) {
    const u=options.size/1160,radius=18*u,pad=5*u;
    ctx.save();ctx.shadowColor='rgba(0,0,0,.65)';ctx.shadowBlur=22*u;ctx.shadowOffsetY=8*u;
    rounded(ctx,{x:box.x-pad,y:box.y-pad,width:box.width+pad*2,height:box.height+pad*2},radius+pad);
    ctx.fillStyle='rgba(24,10,48,.9)';ctx.fill();ctx.shadowColor='transparent';
    ctx.strokeStyle=gradient(ctx,box.x,box.y,box.width,box.height,[[0,PALETTE.pink],[1,PALETTE.gold]]);ctx.lineWidth=2*u;ctx.stroke();
    ctx.save();rounded(ctx,box,radius);ctx.clip();ctx.filter='contrast(1.025) sepia(.025)';options.drawImage(ctx,image,box.x,box.y,box.width,box.height);ctx.filter='none';ctx.restore();
    ctx.strokeStyle='rgba(255,243,218,.8)';ctx.lineWidth=u;ctx.beginPath();ctx.moveTo(box.x+7*u,box.y+18*u);ctx.quadraticCurveTo(box.x+7*u,box.y+7*u,box.x+18*u,box.y+7*u);ctx.stroke();ctx.restore();
  }

  function wordsToLines(ctx,text,width) {
    const lines=[];let line='';
    for(const word of String(text||'').trim().split(/\s+/).filter(Boolean)){
      if(line&&ctx.measureText(line+' '+word).width>width){lines.push(line);line='';}
      if(ctx.measureText(word).width>width){
        if(line){lines.push(line);line='';}
        for(const character of word){if(line&&ctx.measureText(line+character).width>width){lines.push(line);line='';}line+=character;}
      }else line+=(line?' ':'')+word;
    }
    if(line)lines.push(line);return lines;
  }

  function textMetrics(ctx,text,size) {
    const metrics=ctx.measureText(text);
    return {width:Math.max(metrics.width,(metrics.actualBoundingBoxLeft||0)+(metrics.actualBoundingBoxRight||0)),ascent:metrics.actualBoundingBoxAscent||size*.78,descent:Math.max(0,metrics.actualBoundingBoxDescent||0)};
  }

  function fitNeonTitle(ctx,details,options,box) {
    const u=options.size/1160;let size=clamp(options.fontSize*1.2,24,96)*u,lines=[],pillWidth=0,pillSize=0;
    while(size>=10*u){
      pillSize=clamp(size*.52,20*u,34*u);ctx.font=options.fontAt(pillSize);
      pillWidth=details.rating?ctx.measureText(details.rating).width+26*u:0;
      ctx.font=options.fontAt(size);lines=wordsToLines(ctx,details.title,box.width-pillWidth-(pillWidth?18*u:0)-12*u);
      if(lines.length<=2&&lines.length*size*1.13<=box.height)break;size-=u;
    }
    const lineHeight=size*1.13;
    ctx.font=options.fontAt(size);
    return {size,lines,lineHeight,width:Math.max(0,...lines.map(line=>textMetrics(ctx,line,size).width)),pillWidth,pillSize,overflow:lines.length*lineHeight>box.height};
  }

  function drawNeonHeader(ctx,details,options) {
    const u=options.size/1160,rank=String(details.rank||''),rankX=104*u;
    let rankSize=clamp(options.fontSize*2.4,184,192)*u,metrics,digitMetrics;
    do {ctx.font=options.fontAt(rankSize);digitMetrics=textMetrics(ctx,'0123456789',rankSize);if(digitMetrics.ascent+digitMetrics.descent<=140*u)break;rankSize-=u;}while(rankSize>50*u);
    metrics=textMetrics(ctx,rank,rankSize);
    const baseline=Math.min(204*u,210*u-digitMetrics.descent);
    const rankScale=Math.min(1,168*u/Math.max(1,metrics.width));
    const inkTop=baseline-metrics.ascent;
    ctx.save();ctx.textAlign='left';ctx.textBaseline='alphabetic';
    ctx.font=options.fontAt(rankSize);ctx.fillStyle=gradient(ctx,0,inkTop,0,metrics.ascent,[[0,PALETTE.gold],[.5,PALETTE.orange],[1,PALETTE.pink]]);
    ctx.save();ctx.translate(rankX,0);ctx.scale(rankScale,1);
    ctx.shadowColor='rgba(6,0,18,.85)';ctx.shadowBlur=4*u;ctx.shadowOffsetY=5*u;ctx.fillText(rank,0,baseline);
    ctx.shadowColor='rgba(255,46,147,.38)';ctx.shadowBlur=15*u;ctx.shadowOffsetY=0;ctx.fillText(rank,0,baseline);
    ctx.shadowColor='transparent';ctx.lineWidth=.65*u/rankScale;ctx.strokeStyle='rgba(255,235,190,.7)';ctx.strokeText(rank,0,baseline);ctx.restore();
    ctx.shadowColor='transparent';ctx.font=options.fontAt(28*u);ctx.fillStyle='#ffe2a4';
    const hash=textMetrics(ctx,'#',28*u);ctx.fillText('#',66*u,inkTop+hash.ascent);
    ctx.fillStyle=gradient(ctx,0,inkTop,0,baseline-inkTop,[[0,'rgba(255,200,87,.8)'],[1,'rgba(255,46,147,.22)']]);ctx.fillRect(278*u,inkTop,1.3*u,baseline-inkTop);
    const titleBox={x:304*u,y:inkTop,width:780*u,height:Math.max(50*u,baseline-inkTop-40*u)};
    const fit=fitNeonTitle(ctx,details,options,titleBox);
    ctx.font=options.fontAt(fit.size);ctx.fillStyle='#fff5ec';ctx.textBaseline='alphabetic';
    const ascent=textMetrics(ctx,fit.lines[0]||'M',fit.size).ascent;
    ctx.shadowColor='rgba(24,3,46,.65)';ctx.shadowBlur=7*u;ctx.shadowOffsetY=2*u;
    fit.lines.forEach((line,index)=>ctx.fillText(line,titleBox.x,titleBox.y+ascent+index*fit.lineHeight));
    ctx.shadowColor='transparent';ctx.shadowOffsetY=0;
    if(details.rating){
      const height=fit.pillSize+16*u,pill={x:titleBox.x+fit.width+18*u,y:titleBox.y+(fit.lines.length*fit.lineHeight-height)/2,width:fit.pillWidth,height};
      rounded(ctx,pill,height/2);ctx.fillStyle=rgba(details.ratingColor||'#c5a4ff',.25);ctx.fill();ctx.strokeStyle=rgba(details.ratingColor||'#c5a4ff',.7);ctx.lineWidth=u;ctx.stroke();
      ctx.font=options.fontAt(fit.pillSize);ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle=legibleNeonRating(details.ratingColor);
      ctx.shadowColor=rgba(details.ratingColor||'#c5a4ff',.28);ctx.shadowBlur=6*u;ctx.fillText(details.rating,pill.x+pill.width/2,pill.y+pill.height/2);ctx.shadowColor='transparent';
      fit.pill=pill;
    }
    ctx.textAlign='left';ctx.textBaseline='alphabetic';
    let dateSize=clamp(options.fontSize*.6,22,30)*u;
    do{ctx.font=options.fontAt(dateSize);if(ctx.measureText(details.date||'').width<=titleBox.width)break;dateSize-=u;}while(dateSize>12*u);
    ctx.fillStyle='#d8c8ff';if(details.date)ctx.fillText(details.date,titleBox.x,baseline);
    ctx.restore();return {...fit,rankSize,rankScale,rankTop:inkTop,rankBottom:baseline+metrics.descent,dateBaseline:baseline,titleBox};
  }

  function rgba(hex,alpha) {
    const clean=/^#[a-f\d]{6}$/i.test(String(hex))?hex:'#d8c8ff';
    return `rgba(${parseInt(clean.slice(1,3),16)},${parseInt(clean.slice(3,5),16)},${parseInt(clean.slice(5,7),16)},${alpha})`;
  }

  function legibleNeonRating(color) {
    const clean=/^#[a-f\d]{6}$/i.test(String(color))?color:'#d8c8ff';
    const channels=[1,3,5].map(index=>parseInt(clean.slice(index,index+2),16));
    const luminance=rgb=>rgb.map(value=>{const v=value/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
    const background=[56,32,68].map((value,index)=>value*.75+channels[index]*.25);
    for(let mix=0;mix<=1;mix+=.05){
      const ink=channels.map(value=>Math.round(value+(255-value)*mix));
      if((luminance(ink)+.05)/(luminance(background)+.05)>=4.5)return '#'+ink.map(value=>value.toString(16).padStart(2,'0')).join('');
    }
    return '#ffffff';
  }

  function drawNeonFooter(ctx,details,options,box) {
    if(!details.estimate)return null;
    const u=options.size/1160,label=String(details.estimateLabel||'').trim(),value=String(details.estimate),gap=label?24*u:0;
    let size=clamp(options.fontSize*1.3,30,96)*u,labelSize=clamp(options.fontSize*.55,20,32)*u,labelWidth=0,valueWidth=0;
    do{
      ctx.font=options.fontAt(labelSize);labelWidth=ctx.measureText(label).width;
      ctx.font=options.fontAt(size);valueWidth=ctx.measureText(value).width;
      if(labelWidth+gap+valueWidth<=box.width-80*u)break;size-=u;labelSize=Math.max(14*u,labelSize-u*.25);
    }while(size>12*u);
    const x=box.x+(box.width-labelWidth-gap-valueWidth)/2,y=box.y+box.height/2;
    ctx.save();ctx.textAlign='left';ctx.textBaseline='middle';ctx.font=options.fontAt(labelSize);ctx.fillStyle='#d8c8ff';if(label)ctx.fillText(label,x,y);
    ctx.font=options.fontAt(size);ctx.fillStyle=gradient(ctx,x+labelWidth+gap,y-size/2,valueWidth,size,[[0,'#ff78b9'],[1,'#ffc071']]);
    ctx.shadowColor='rgba(255,46,147,.25)';ctx.shadowBlur=8*u;ctx.fillText(value,x+labelWidth+gap,y);ctx.restore();
    return {size,labelSize,width:labelWidth+gap+valueWidth,x,y};
  }

  function drawNeonSunsetSlide(canvas,details,options) {
    const size=canvas.width,layout=neonSunsetLayout(size),ctx=canvas.getContext('2d');
    options={...options,size};
    const cache=options.cache||((target,key,w,h,paint)=>paint(target));
    const staticKey=`${VERSION}:glass:${size}:${!!details.estimate}`;
    const photoKey=JSON.stringify([VERSION,'photos',size,options.roundPhotos,!!details.estimate,...(options.imageKeys||[])]);
    cache(ctx,photoKey,size,size,layer=>{
      cache(layer,staticKey,size,size,background=>{
        cache(background,`${VERSION}:background:${size}`,size,size,paint=>drawNeonBackground(paint,size,options));
        drawNeonGlassPanel(background,layout.header.x,layout.header.y,layout.header.width,layout.header.height,22*layout.u,options);
        if(details.estimate)drawNeonGlassPanel(background,layout.footer.x,layout.footer.y,layout.footer.width,layout.footer.height,20*layout.u,{...options,footer:true});
      });
      drawNeonPhotoFrame(layer,layout.photo,options.roundPhotos?20*layout.u:0,details.images?.[0],options);
      if(details.images?.[1]?.img||details.images?.[1]?.width||details.images?.[1]?.naturalWidth)drawNeonInsetPhoto(layer,options.inset,details.images[1],options);
      drawNeonFilmGrain(layer,size,options,.12);
    });
    const header=drawNeonHeader(ctx,details,options),footer=drawNeonFooter(ctx,details,options,layout.footer);
    return {layout,header,footer};
  }

  const api={PALETTE,neonSunsetLayout,drawNeonSunsetSlide,drawNeonBackground,drawNeonSunAndHorizon,drawNeonPattern,drawNeonGlassPanel,drawNeonPhotoFrame,drawNeonInsetPhoto,drawNeonHeader,drawNeonFooter,fitNeonTitle};
  root.NeonSunset=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
