(function(root){
  'use strict';
  const SIZE=1800;
  const FONTS={script:'"Thumbnail Script", cursive',caveat:'"Thumbnail Caveat", cursive',serif:'Georgia, serif',sans:'"Thumbnail Sans", sans-serif'};
  const DEFAULTS={intro:'Ranking All',highlight:'10',title:'EF5 tornadoes',subtitle:'by their peak intensity',caption:'Pictured: 1990 Stratton - Trenton - McCook, NE F4',accent:'#a400ef',color:'#ffffff',background:'#030304',font:'script',size:100,radius:38,border:3,texture:true};
  const backgrounds=new Map(),fontLoads=new Map();
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
  const color=(value,fallback)=>/^#[a-f\d]{6}$/i.test(String(value))?value:fallback;

  function dimensions(){return {width:SIZE,height:SIZE};}
  function layout(){
    return {width:SIZE,height:SIZE,photos:[
      {x:38,y:505,width:1042,height:1124},
      {x:1100,y:505,width:662,height:514},
      {x:1100,y:1043,width:662,height:586}],
      intro:{x:82,y:14,width:1636,height:142},
      title:{x:82,y:150,width:1636,height:207},
      subtitle:{x:100,y:351,width:1600,height:114},
      caption:{x:260,y:1674,width:1280,height:80}};
  }

  function fontAt(size,font='script'){
    return `${font==='sans'?'700':font==='serif'?'italic 400':'400'} ${size}px ${FONTS[font]||FONTS.script}`;
  }

  function loadFont(font='script'){
    if(typeof document==='undefined'||!document.fonts)return Promise.resolve();
    const key=FONTS[font]?font:'script';
    if(!fontLoads.has(key))fontLoads.set(key,document.fonts.load(fontAt(80,key)).catch(error=>{fontLoads.delete(key);throw error;}));
    return fontLoads.get(key);
  }

  function measure(ctx,text,size){
    const m=ctx.measureText(text);
    return {width:m.width,left:Math.max(0,m.actualBoundingBoxLeft||0),right:Math.max(m.width,m.actualBoundingBoxRight||0),ascent:m.actualBoundingBoxAscent||size*.8,descent:Math.max(0,m.actualBoundingBoxDescent||size*.2)};
  }

  function drawLine(ctx,runs,box,maxSize,font){
    let size=maxSize,metrics,total,ascent,descent,left,right;
    for(let pass=0;pass<8;pass++){
      ctx.font=fontAt(size,font);metrics=runs.map(run=>measure(ctx,run.text,size));
      total=metrics.reduce((sum,m)=>sum+m.width,0);ascent=Math.max(0,...metrics.map(m=>m.ascent));descent=Math.max(0,...metrics.map(m=>m.descent));
      left=metrics[0]?.left||0;right=metrics.length?metrics.at(-1).right-metrics.at(-1).width:0;
      const scale=Math.min(1,box.width/Math.max(1,total+left+right),box.height/Math.max(1,ascent+descent));
      if(scale>=.999)break;size*=scale*.995;
    }
    const baseline=box.y+(box.height+ascent-descent)/2;
    let x=box.x+(box.width-total-left-right)/2+left;
    ctx.save();ctx.font=fontAt(size,font);ctx.textAlign='left';ctx.textBaseline='alphabetic';
    runs.forEach((run,index)=>{ctx.fillStyle=run.color;ctx.fillText(run.text,x,baseline);x+=metrics[index].width;});ctx.restore();
    return {size,width:total+left+right,height:ascent+descent,baseline};
  }

  function backdrop(ctx,settings,createCanvas){
    const key=JSON.stringify([settings.background,settings.texture]);
    let canvas=backgrounds.get(key);
    if(!canvas){
      canvas=createCanvas(SIZE,SIZE);const layer=canvas.getContext('2d');
      layer.fillStyle=settings.background;layer.fillRect(0,0,SIZE,SIZE);
      if(settings.texture){
        let seed=0x71a635;const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
        const pixels=layer.createImageData(SIZE,SIZE);
        for(let i=0;i<pixels.data.length;i+=4){pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=random()>.5?255:0;pixels.data[i+3]=Math.floor(random()*9);}
        const grain=createCanvas(SIZE,SIZE);grain.getContext('2d').putImageData(pixels,0,0);layer.drawImage(grain,0,0);
        layer.strokeStyle='rgba(255,255,255,.012)';layer.lineWidth=1;
        for(let y=-SIZE;y<SIZE*2;y+=6){layer.beginPath();layer.moveTo(0,y);layer.lineTo(SIZE,y-SIZE*.8);layer.stroke();}
        const shade=layer.createRadialGradient(900,900,300,900,900,1300);shade.addColorStop(0,'rgba(0,0,0,0)');shade.addColorStop(1,'rgba(0,0,0,.5)');layer.fillStyle=shade;layer.fillRect(0,0,SIZE,SIZE);
      }
      backgrounds.set(key,canvas);while(backgrounds.size>3)backgrounds.delete(backgrounds.keys().next().value);
    }
    ctx.drawImage(canvas,0,0);
  }

  function drawCaption(ctx,text,box,accent,ink){
    if(!text)return null;
    let size=40,spacing=4,width;
    do{ctx.font=`400 ${size}px Arial, sans-serif`;width=ctx.measureText(text).width+Math.max(0,Array.from(text).length-1)*spacing;if(width<=box.width)break;size-=1;spacing=Math.max(1.2,spacing-.12);}while(size>12);
    ctx.font=`400 ${size}px Arial, sans-serif`;width=ctx.measureText(text).width+Math.max(0,Array.from(text).length-1)*spacing;
    if(width>box.width){const scale=box.width/width;size*=scale;spacing*=scale;width=box.width;}
    const baseline=box.y+box.height/2+size*.32;
    let x=(SIZE-width)/2;
    ctx.save();ctx.font=`400 ${size}px Arial, sans-serif`;ctx.fillStyle=ink;ctx.textBaseline='alphabetic';ctx.textAlign='left';
    for(const letter of text){ctx.fillText(letter,x,baseline);x+=ctx.measureText(letter).width+spacing;}
    const y=box.y+box.height/2+3,gap=32,left=(SIZE-width)/2;
    [[64,left-gap],[SIZE-left+gap,SIZE-64]].forEach(([from,to])=>{
      if(to<=from)return;const line=ctx.createLinearGradient(from,y,to,y);line.addColorStop(0,'rgba(0,0,0,0)');line.addColorStop(.2,accent);line.addColorStop(.8,accent);line.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=line;ctx.fillRect(from,y,to-from,3);
    });ctx.restore();return {size,width,baseline};
  }

  function render(ctx,options={}){
    const settings={...DEFAULTS,...options};
    for(const key of ['intro','highlight','title','subtitle','caption'])settings[key]=clean(settings[key]);
    for(const key of ['accent','color','background'])settings[key]=color(settings[key],DEFAULTS[key]);
    settings.size=clamp(Number(settings.size)||100,50,140);
    settings.radius=clamp(Number(settings.radius)||0,0,72);settings.border=clamp(Number(settings.border)||0,0,10);
    const createCanvas=options.createCanvas||((w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;});
    const grid=layout();backdrop(ctx,settings,createCanvas);
    const intro=[{text:settings.intro+(settings.highlight&&settings.intro?' ':''),color:settings.color}];
    if(settings.highlight)intro.push({text:settings.highlight,color:settings.accent});
    const text=[drawLine(ctx,intro,grid.intro,112*settings.size/100,settings.font),
      drawLine(ctx,[{text:settings.title,color:settings.color}],grid.title,212*settings.size/100,settings.font),
      drawLine(ctx,[{text:settings.subtitle,color:settings.color}],grid.subtitle,112*settings.size/100,settings.font)];
    grid.photos.forEach((box,index)=>{
      const slot=options.items?.[index];ctx.save();ctx.beginPath();ctx.roundRect(box.x,box.y,box.width,box.height,settings.radius);
      if(slot?.img){ctx.clip();options.drawPhoto(ctx,slot,box,index);ctx.restore();}
      else{ctx.fillStyle='#14151a';ctx.fill();ctx.restore();ctx.save();ctx.font='400 30px Arial, sans-serif';ctx.fillStyle='#b5b8c1';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(['Main photo','Top-right photo','Bottom-right photo'][index],box.x+box.width/2,box.y+box.height/2);ctx.restore();}
      if(settings.border){ctx.save();ctx.beginPath();ctx.roundRect(box.x,box.y,box.width,box.height,settings.radius);ctx.strokeStyle=settings.color;ctx.lineWidth=settings.border;ctx.stroke();ctx.restore();}
    });
    return {layout:grid,text,caption:drawCaption(ctx,settings.caption,grid.caption,settings.accent,settings.color)};
  }
  const api={SIZE,FONTS,DEFAULTS,dimensions,layout,render,loadFont,fontAt};
  root.TitleThumbnail=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
