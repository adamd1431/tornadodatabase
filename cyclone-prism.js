import { drawPhotoEditorial } from './cyclone-photo-editorial.js?v=prism-1';
import { drawCoverImageTreatment } from './cyclone-comparison-styles.js?v=vice-gold-1';

export const PRISM_APPEARANCE = Object.freeze({font:'inter',color:'#ffffff',accent:'#ffffff',ownerAccent:'#a9e3dc',coverFilter:'none',coverFilterAmount:60,auraStrength:64,headingAlign:'left',cornerRadius:0});
const processedPhotos = new WeakMap();

function surface(width,height){
  if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(width,height);
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;return canvas;
}

// Key the cloud layer from the photograph, preserving its actual shape and eye.
function cloudLayer(image,state,frame,width,height,imageFrame,layout){
  const key=JSON.stringify([width,height,frame.zoom,frame.x,frame.y,frame.fit,state.enhance,state.monochrome,layout.footer.y]);
  const previous=processedPhotos.get(image);if(previous?.key===key)return previous;
  const photo=surface(width,height);if(!photo)return null;
  const ctx=photo.getContext('2d',{willReadFrequently:true}),crop=imageFrame(image.width,image.height,width,height,frame);
  ctx.filter=`grayscale(${state.monochrome?1:.8}) contrast(${state.enhance?1.22:1.08}) brightness(1.02)`;
  ctx.drawImage(image,crop.x,crop.y,crop.width,crop.height);ctx.filter='none';
  const photoHeight=Math.max(1,layout.footer.y),focus={x:width*.52,y:photoHeight*.58};
  // A local contrast pass uses the real image detail; it never draws an eye.
  const softWidth=Math.min(1024,width),softHeight=Math.max(1,Math.round(height*softWidth/width)),soft=surface(softWidth,softHeight),softCtx=soft.getContext('2d',{willReadFrequently:true});
  softCtx.filter=`blur(${softWidth*.004}px)`;softCtx.drawImage(photo,0,0,softWidth,softHeight);
  const softPixels=softCtx.getImageData(0,0,softWidth,softHeight).data;
  const luma=(data,i)=>(data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722)/255;
  const pixels=ctx.getImageData(0,0,width,height),data=pixels.data;
  for(let i=0;i<data.length;i+=4){
    let light=luma(data,i);
    const x=i/4%width,y=Math.floor(i/4/width),distance=Math.hypot(x-focus.x,y-focus.y)/width;
    if(distance<.28){
      const sx=Math.max(0,Math.min(softWidth-1,(x+.5)*softWidth/width-.5)),sy=Math.max(0,Math.min(softHeight-1,(y+.5)*softHeight/height-.5)),left=Math.floor(sx),top=Math.floor(sy),dx=sx-left,dy=sy-top;
      const right=Math.min(left+1,softWidth-1),bottom=Math.min(top+1,softHeight-1);
      const mean=(luma(softPixels,(top*softWidth+left)*4)*(1-dx)+luma(softPixels,(top*softWidth+right)*4)*dx)*(1-dy)+(luma(softPixels,(bottom*softWidth+left)*4)*(1-dx)+luma(softPixels,(bottom*softWidth+right)*4)*dx)*dy;
      const weight=Math.max(0,Math.min(1,(.28-distance)/.15)),contrast=Math.max(-.16,Math.min(.08,(light-mean)*(state.enhance?1.1:.8)))*weight;
      for(let c=0;c<3;c++)data[i+c]+=contrast*255;
      light=luma(data,i);
    }
    const alpha=Math.max(0,Math.min(1,(light-.20)/.52));data[i+3]*=alpha*alpha*(3-2*alpha);
  }
  ctx.putImageData(pixels,0,0);
  ctx.save();ctx.translate(focus.x,focus.y);ctx.scale(width,photoHeight);
  const fade=ctx.createRadialGradient(0,0,.18,0,0,.47);
  fade.addColorStop(0,'#fff');fade.addColorStop(.35,'rgba(255,255,255,.95)');fade.addColorStop(1,'rgba(255,255,255,0)');
  ctx.globalCompositeOperation='destination-in';ctx.fillStyle=fade;ctx.fillRect(-.52,-.58,1,height/photoHeight);ctx.restore();
  const effectWidth=Math.min(768,width),effectHeight=Math.max(1,Math.round(height*effectWidth/width)),glow=surface(effectWidth,effectHeight);
  const glowCtx=glow.getContext('2d',{willReadFrequently:true});glowCtx.drawImage(photo,0,0,effectWidth,effectHeight);
  const rays=glowCtx.getImageData(0,0,effectWidth,effectHeight),source=new Uint8ClampedArray(rays.data),colors=[[112,45,224],[174,53,221],[234,78,179],[209,162,95],[177,58,218],[111,60,210],[226,69,160],[139,48,225],[112,45,224]];
  for(let y=0;y<effectHeight;y++)for(let x=0;x<effectWidth;x++){
    const i=(y*effectWidth+x)*4,light=(source[i]+source[i+1]+source[i+2])/765;
    const neighbor=i>=effectWidth*4?i-effectWidth*4:i,detail=Math.abs(source[i]-source[neighbor])/255;
    const angle=(Math.atan2(y-focus.y*effectWidth/width,x-focus.x*effectWidth/width)+Math.PI)/(2*Math.PI)*(colors.length-1),a=Math.floor(angle),fraction=angle-a;
    for(let c=0;c<3;c++)rays.data[i+c]=state.monochrome?220:colors[a][c]*(1-fraction)+colors[Math.min(a+1,colors.length-1)][c]*fraction;
    rays.data[i+3]=source[i+3]*Math.max(0,Math.min(1,(light-.35)*1.5))*(.25+Math.min(.75,detail*12));
  }
  glowCtx.putImageData(rays,0,0);
  const trails=surface(effectWidth,effectHeight),trailCtx=trails.getContext('2d');
  trailCtx.save();trailCtx.globalCompositeOperation='screen';
  for(let i=24;i>=1;i--){
    const zoom=1.01+i*.010;trailCtx.globalAlpha=.38*(1-i/40);
    trailCtx.drawImage(glow,focus.x*effectWidth/width*(1-zoom),focus.y*effectWidth/width*(1-zoom),effectWidth*zoom,effectHeight*zoom);
  }
  trailCtx.restore();
  // Keep the colored trails at the cloud perimeter and out of the dark eye.
  trailCtx.save();trailCtx.translate(focus.x*effectWidth/width,focus.y*effectWidth/width);trailCtx.scale(effectWidth,photoHeight*effectWidth/width);
  const rim=trailCtx.createRadialGradient(0,0,0,0,0,.75);
  rim.addColorStop(0,'rgba(255,255,255,0)');rim.addColorStop(.32,'rgba(255,255,255,0)');rim.addColorStop(.53,'rgba(255,255,255,.7)');rim.addColorStop(.68,'#fff');rim.addColorStop(1,'rgba(255,255,255,.05)');
  trailCtx.globalCompositeOperation='destination-in';trailCtx.fillStyle=rim;trailCtx.fillRect(-.52,-.58,1,height/photoHeight);trailCtx.restore();
  const result={key,photo,trails,focus};processedPhotos.set(image,result);return result;
}

function drawPrismBackground(ctx,image,state,frame,width,height,imageFrame,layout){
  ctx.save();ctx.fillStyle='#020208';ctx.fillRect(0,0,width,height);
  if(image){
    const layer=cloudLayer(image,state,frame,width,height,imageFrame,layout);
    if(layer){
      const power=state.auraStrength/100;
      ctx.save();ctx.globalCompositeOperation='screen';
      ctx.globalAlpha=power;ctx.drawImage(layer.trails,0,0,width,height);
      ctx.restore();
      ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=power*.10;ctx.filter=`blur(${width*.004}px)`;
      ctx.drawImage(layer.trails,0,0,width,height);ctx.restore();
      ctx.drawImage(layer.photo,0,0,width,height);
    }else{
      const crop=imageFrame(image.width,image.height,width,height,frame);ctx.save();
      ctx.filter=`grayscale(${state.monochrome?1:.8}) contrast(1.08) brightness(1.02)`;
      ctx.drawImage(image,crop.x,crop.y,crop.width,crop.height);ctx.restore();
    }
    if(state.coverFilter!=='none')drawCoverImageTreatment(ctx,state,width,height);
  }
  ctx.save();ctx.translate(width*.52,layout.footer.y*.58);ctx.scale(width,Math.max(1,layout.footer.y));
  const edge=ctx.createRadialGradient(0,0,.19,0,0,.72);
  edge.addColorStop(0,'rgba(0,0,0,0)');edge.addColorStop(.45,'rgba(0,0,0,0)');edge.addColorStop(.78,'rgba(0,0,0,.65)');edge.addColorStop(1,'rgba(0,0,0,.98)');
  ctx.fillStyle=edge;ctx.fillRect(-.52,-.58,1,height/Math.max(1,layout.footer.y));ctx.restore();
  const start=layout.footer.y-.06*width*layout.fit,shade=ctx.createLinearGradient(0,start,0,height);
  shade.addColorStop(0,'rgba(2,2,8,0)');shade.addColorStop(.30,'rgba(2,2,8,.78)');shade.addColorStop(.88,'#020208');shade.addColorStop(1,'#020208');
  ctx.fillStyle=shade;ctx.fillRect(0,start,width,height-start);ctx.restore();
}

export function drawPrism(ctx,image,state,frame,inset,options){
  return drawPhotoEditorial(ctx,image,state,frame,inset,{...options,backgroundRenderer:drawPrismBackground});
}
