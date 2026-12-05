(function(root){
  'use strict';
  function layout(options={}){
    const width=1080,height=1080,count=Math.max(4,Math.min(8,Math.round(Number(options.outerCount)||8)));
    const centerSize=Math.max(360,Math.min(500,Number(options.centerSize)||454)),outerSize=226,orbit=378;
    const box=(cx,cy,size,index)=>({x:cx-size/2,y:cy-size/2,width:size,height:size,cx,cy,radius:size/2,index});
    const circles=[box(width/2,height/2,centerSize,0)];
    for(let i=0;i<count;i++){
      const angle=-Math.PI/2+i*Math.PI*2/count;
      circles.push(box(width/2+Math.cos(angle)*orbit,height/2+Math.sin(angle)*orbit,outerSize,i+1));
    }
    return {width,height,circles};
  }
  function color(value,fallback){return /^#[0-9a-f]{6}$/i.test(value)?value:fallback;}
  function render(ctx,options={}){
    const grid=layout(options),border=Math.max(0,Math.min(10,Number(options.borderWidth??3) || 0));
    ctx.save();ctx.fillStyle=color(options.background,'#000000');ctx.fillRect(0,0,grid.width,grid.height);
    for(const box of grid.circles){
      const slot=options.items?.[box.index];
      ctx.save();ctx.beginPath();ctx.arc(box.cx,box.cy,box.radius,0,Math.PI*2);ctx.clip();
      ctx.fillStyle='#111a28';ctx.fillRect(box.x,box.y,box.width,box.height);
      if(slot?.img){
        if(options.drawPhoto)options.drawPhoto(ctx,slot,box);
        else{
          const iw=slot.img.naturalWidth||slot.img.width,ih=slot.img.naturalHeight||slot.img.height,scale=Math.max(box.width/iw,box.height/ih);
          ctx.drawImage(slot.img,box.cx-iw*scale/2,box.cy-ih*scale/2,iw*scale,ih*scale);
        }
      }else{
        ctx.fillStyle='#a5b3c8';ctx.font=`500 ${box.index?28:34}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(box.index?String(box.index):'Center photo',box.cx,box.cy);
      }
      ctx.restore();
      if(border){ctx.beginPath();ctx.arc(box.cx,box.cy,box.radius-border/2,0,Math.PI*2);ctx.strokeStyle=color(options.borderColor,'#e8edf6');ctx.lineWidth=border;ctx.stroke();}
    }
    ctx.restore();return grid;
  }
  const api={layout,render,dimensions:()=>({width:1080,height:1080})};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.CircleOrbit=api;
})(typeof window!=='undefined'?window:globalThis);
