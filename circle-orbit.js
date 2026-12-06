(function(root){
  'use strict';
  const DEFAULT_TITLE='Strongest Tornado Ever?';
  const ORIGINAL_TITLE='What is the Strongest Tornado in Recorded History?';
  function layout(options={}){
    const portrait=options.mystery&&options.format==='tiktok';
    const width=options.mystery&&!portrait?1600:1080,height=portrait?1920:options.mystery?900:1080,count=Math.max(4,Math.min(8,Math.round(Number(options.outerCount)||8)));
    const titleHeight=0,scale=portrait?.9:options.mystery?.8:1,cx=portrait?515:options.mystery?1120:width/2;
    const centerSize=Math.max(360,Math.min(500,Number(options.centerSize)||454))*scale,outerSize=Math.max(100,Math.min(270,Number(options.outerSize)||226))*scale,orbit=Math.max(378*scale,(centerSize+outerSize)/2+12*scale),cy=portrait?1220:height/2;
    const box=(cx,cy,size,index)=>({x:cx-size/2,y:cy-size/2,width:size,height:size,cx,cy,radius:size/2,index});
    const circles=[box(cx,cy,centerSize,0)];
    for(let i=0;i<count;i++){
      const angle=-Math.PI/2+i*Math.PI*2/count;
      circles.push(box(cx+Math.cos(angle)*orbit,cy+Math.sin(angle)*orbit,outerSize,i+1));
    }
    return {width,height,circles,titleHeight,portrait,titleBox:portrait?{x:60,y:140,width:910,height:590}:options.mystery?{x:65,y:90,width:590,height:650}:null};
  }
  function color(value,fallback){return /^#[0-9a-f]{6}$/i.test(value)?value:fallback;}
  function drawMystery(ctx,box){
    const sky=ctx.createRadialGradient(box.cx-box.radius*.35,box.cy-box.radius*.4,0,box.cx,box.cy,box.radius*1.4);sky.addColorStop(0,'#ffffff');sky.addColorStop(.55,'#b9b9b9');sky.addColorStop(1,'#333333');ctx.fillStyle=sky;ctx.fillRect(box.x,box.y,box.width,box.height);
    ctx.save();ctx.translate(box.cx,box.cy);ctx.scale(box.radius,box.radius);ctx.fillStyle='#080808';
    ctx.beginPath();ctx.moveTo(-1,-.65);ctx.bezierCurveTo(-.6,-.85,.4,-.78,1,-.61);ctx.bezierCurveTo(.77,-.34,.45,-.12,.25,.27);ctx.bezierCurveTo(.12,.51,.08,.75,.22,.93);ctx.bezierCurveTo(-.05,.89,-.18,.77,-.20,.58);ctx.bezierCurveTo(-.25,.2,-.52,-.22,-1,-.65);ctx.closePath();ctx.fill();ctx.restore();
    ctx.font=`900 ${box.radius*1.42}px Inter, Arial, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=box.radius*.07;ctx.strokeStyle='#080808';ctx.fillStyle='#ffffff';ctx.shadowColor='rgba(0,0,0,.7)';ctx.shadowBlur=18;ctx.strokeText('?',box.cx,box.cy+box.radius*.04);ctx.fillText('?',box.cx,box.cy+box.radius*.04);
  }
  function drawTitle(ctx,title,grid){
    const portrait=grid.portrait,clean=String(title||DEFAULT_TITLE).trim(),maxWidth=portrait?910:590;
    const punchy=clean===DEFAULT_TITLE;
    let lines=punchy?['STRONGEST','TORNADO','EVER?']:clean===ORIGINAL_TITLE?['What is the','Strongest','Tornado','in Recorded','History?']:[];
    if(!lines.length){
      ctx.font='900 64px Inter, Arial, sans-serif';let line='';
      for(const word of clean.split(/\s+/)){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>maxWidth){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);
      if(lines.length>6)lines=[clean];
    }
    ctx.save();ctx.textAlign=portrait?'center':'left';ctx.textBaseline='alphabetic';ctx.strokeStyle='#08070b';ctx.lineWidth=punchy?14:7;ctx.lineJoin='round';ctx.shadowColor='rgba(0,0,0,.95)';ctx.shadowBlur=20;ctx.shadowOffsetY=10;
    const standard=clean===ORIGINAL_TITLE,sizes=punchy?(portrait?[172,192,194]:[133,150,166]):standard?(portrait?[58,122,156,58,108]:[52,112,138,54,100]):lines.map(()=>76),baselines=punchy?(portrait?[300,480,670]:[270,440,635]):standard?(portrait?[200,340,505,600,715]:[175,310,455,557,683]):lines.map((_,i)=>170+i*Math.min(105,560/Math.max(1,lines.length-1))),x=portrait?515:65,family=punchy?'"Barlow Condensed", Impact, sans-serif':'Inter, Arial, sans-serif';
    lines.forEach((line,i)=>{let size=sizes[i];ctx.font=`900 ${size}px ${family}`;const measured=ctx.measureText(line).width;if(measured>maxWidth){size*=maxWidth/measured;ctx.font=`900 ${size}px ${family}`;}ctx.fillStyle=punchy&&i===2?'#ffe34b':standard&&i===2?'#c68aff':'#ffffff';ctx.strokeText(line,x,baselines[i]);ctx.fillText(line,x,baselines[i]);});ctx.restore();
  }
  function drawAtmosphere(ctx,options,grid){
    const image=options.items?.slice(1).find(item=>item?.img)?.img;
    if(image){const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height,s=Math.max(grid.width/iw,grid.height/ih);ctx.save();ctx.globalAlpha=.42;ctx.filter='blur(4px) grayscale(.7) contrast(1.4)';ctx.drawImage(image,(grid.width-iw*s)/2,(grid.height-ih*s)/2,iw*s,ih*s);ctx.restore();}
    const center=grid.circles[0],aura=ctx.createRadialGradient(center.cx,center.cy,80,center.cx,center.cy,grid.portrait?1100:870);aura.addColorStop(0,'rgba(122,50,214,.34)');aura.addColorStop(.55,'rgba(78,29,140,.22)');aura.addColorStop(1,'rgba(0,0,0,.86)');ctx.fillStyle=aura;ctx.fillRect(0,0,grid.width,grid.height);
  }
  function render(ctx,options={}){
    const grid=layout(options),border=Math.max(0,Math.min(10,Number(options.borderWidth??3) || 0));
    ctx.save();ctx.fillStyle=color(options.background,'#000000');ctx.fillRect(0,0,grid.width,grid.height);
    if(options.mystery){drawAtmosphere(ctx,options,grid);drawTitle(ctx,options.title,grid);}
    for(const box of grid.circles){
      const slot=options.items?.[box.index];
      ctx.save();ctx.beginPath();ctx.arc(box.cx,box.cy,box.radius,0,Math.PI*2);ctx.clip();
      ctx.fillStyle='#111a28';ctx.fillRect(box.x,box.y,box.width,box.height);
      if(options.mystery&&box.index===0)drawMystery(ctx,box);
      else if(slot?.img){
        if(options.mystery)ctx.filter='contrast(1.13) brightness(1.16) saturate(1.06)';
        if(options.drawPhoto)options.drawPhoto(ctx,slot,box);
        else{
          const iw=slot.img.naturalWidth||slot.img.width,ih=slot.img.naturalHeight||slot.img.height,scale=Math.max(box.width/iw,box.height/ih);
          ctx.drawImage(slot.img,box.cx-iw*scale/2,box.cy-ih*scale/2,iw*scale,ih*scale);
        }
      }else{
        ctx.fillStyle='#a5b3c8';ctx.font=`500 ${box.index?28:34}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(box.index?String(box.index):'Center photo',box.cx,box.cy);
      }
      ctx.restore();
      if(border){ctx.save();if(options.mystery){ctx.shadowColor=box.index?'#7d3ee1':'#b36cff';ctx.shadowBlur=box.index?24:48;}ctx.beginPath();ctx.arc(box.cx,box.cy,box.radius-border/2,0,Math.PI*2);ctx.strokeStyle=color(options.borderColor,'#e8edf6');ctx.lineWidth=border;ctx.stroke();ctx.restore();}
    }
    ctx.restore();return grid;
  }
  const api={layout,render,DEFAULT_TITLE,dimensions:options=>{const {width,height}=layout(options);return {width,height};}};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.CircleOrbit=api;
})(typeof window!=='undefined'?window:globalThis);
