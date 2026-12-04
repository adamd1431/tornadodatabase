import { graphicCanvasFont } from './graphic-fonts.js';
import { fittedText, noteText } from './cyclone-clean-glass.js?v=photo-editorial-1';
import { drawCoverImageTreatment } from './cyclone-comparison-styles.js?v=vice-gold-1';

export const PHOTO_EDITORIAL_APPEARANCE = Object.freeze({font:'inter',color:'#ffffff',accent:'#ffffff',ownerAccent:'#a9e3dc',coverFilter:'violet',coverFilterAmount:84,auraStrength:68,headingAlign:'left',cornerRadius:0});
const MUTED = 'rgba(255,255,255,.65)';

export function photoEditorialLayout(state, width, height) {
  const fit = Math.min(1, height / (width * .85)), margin = .045 * width;
  const wideTitle = [...state.name].length > 20;
  const footerHeight=(wideTitle?.33+.07*Math.max(0,state.textScale/100-1):.21)*width*fit;
  const footer = {x:margin,y:height-margin-footerHeight,width:width-2*margin,height:footerHeight};
  const top = footer.y + .018 * width * fit, titleHeight = .070 * width * fit * state.textScale / 100;
  const title = {x:margin,y:top,width:wideTitle?footer.width:.28*width,height:titleHeight};
  const metadata = {x:margin,y:top+titleHeight+.012*width*fit,width:title.width,height:(wideTitle?.028:.078)*width*fit};
  const statTop = wideTitle ? Math.max(metadata.y+metadata.height+.018*width*fit,top+.10*width*fit) : top;
  const columns = wideTitle ? [{x:margin,width:width*.435},{x:width*.52,width:width*.435}] : [{x:width*.37,width:width*.265},{x:width*.69,width:width*.265}];
  return {fit,margin,footer,title,metadata,wideTitle,columns,statTop,
    headerBaseline:statTop+.020*width*fit,windBaseline:statTop+.082*width*fit,ktBaseline:statTop+.109*width*fit,pressureBaseline:statTop+.15*width*fit,
    note:{x:margin,y:footer.y-.075*width*fit,width:footer.width,height:.053*width*fit}};
}

function drawBackground(ctx,image,state,frame,width,height,imageFrame,layout) {
  const base=ctx.createLinearGradient(0,0,width,height);base.addColorStop(0,'#121124');base.addColorStop(1,'#060711');
  ctx.fillStyle=base;ctx.fillRect(0,0,width,height);
  if(image){
    const crop=imageFrame(image.width,image.height,width,height,frame);
    const violet=state.coverFilter==='violet',strength=state.coverFilterAmount/100;
    ctx.save();ctx.filter=`${violet?`grayscale(${strength*.55}) contrast(1.14) saturate(1.15)`:'saturate(.95)'}${state.monochrome?' grayscale(1)':''}${state.enhance?' contrast(1.14) saturate(1.1)':''}`;
    ctx.drawImage(image,crop.x,crop.y,crop.width,crop.height);ctx.restore();
    if(state.coverFilter!=='none')drawCoverImageTreatment(ctx,state,width,height);
  }
  const photoHeight=Math.max(1,layout.footer.y),depth=state.auraStrength/100;
  ctx.save();ctx.translate(width*.52,photoHeight*.58);ctx.scale(width,photoHeight);
  const vignette=ctx.createRadialGradient(0,0,.13,0,0,.68);
  vignette.addColorStop(0,'rgba(5,4,18,0)');vignette.addColorStop(.20,'rgba(5,4,18,0)');
  vignette.addColorStop(.50,`rgba(5,4,18,${.16+depth*.18})`);
  vignette.addColorStop(.78,`rgba(5,4,18,${.62+depth*.34})`);vignette.addColorStop(1,'rgba(5,4,18,.96)');
  ctx.fillStyle=vignette;ctx.fillRect(-.52,-.58,1,height/photoHeight);ctx.restore();
  const start=layout.footer.y-.085*width*layout.fit,shade=ctx.createLinearGradient(0,start,0,height);
  shade.addColorStop(0,'rgba(7,7,20,0)');shade.addColorStop(.28,'rgba(7,7,20,.65)');shade.addColorStop(.82,'rgba(7,7,20,.97)');shade.addColorStop(.96,'#070714');shade.addColorStop(1,'#070714');
  ctx.fillStyle=shade;ctx.fillRect(0,start,width,height-start);
}

export function drawPhotoEditorial(ctx,image,state,frame,inset,{width,height,sections,imageFrame,insetFrame,backgroundRenderer=drawBackground}) {
  const layout=photoEditorialLayout(state,width,height),{fit,margin,title,metadata,columns}=layout;
  ctx.save();backgroundRenderer(ctx,image,state,frame,width,height,imageFrame,layout);
  if(image&&inset&&insetFrame){
    ctx.save();ctx.beginPath();ctx.roundRect(insetFrame.x,insetFrame.y,insetFrame.width,insetFrame.height,insetFrame.radius);ctx.clip();
    const crop=imageFrame(inset.width,inset.height,insetFrame.width,insetFrame.height);
    ctx.drawImage(inset,insetFrame.x+crop.x,insetFrame.y+crop.y,crop.width,crop.height);ctx.restore();
  }
  if(state.showCounter)fittedText(ctx,`PEAK ${state.peak} / ${state.total}`,{x:margin,y:margin,width:width-2*margin,height:.03*width},{size:.018*width,align:'right'});
  ctx.save();if(state.shadow){ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=.012*width;ctx.shadowOffsetY=.002*width;}
  fittedText(ctx,state.name||'Storm',title,{font:state.font,face:'600',size:(layout.wideTitle?.049:.064)*width*fit*state.textScale/100,color:state.color});ctx.restore();
  noteText(ctx,{note:[state.year,state.identifier||state.subtitle].filter(Boolean).join('  ·  ')},metadata,.018*width*fit*state.subtitleScale/135);
  noteText(ctx,state,layout.note,.016*width*fit*state.noteScale/170);
  const numberSize=.042*width*fit,unitSize=numberSize*.38,labelSize=.016*width*Math.sqrt(fit),labelHeight=.026*width;
  ctx.save();ctx.font=graphicCanvasFont('inter',unitSize,'500');ctx.letterSpacing='0px';
  const unitWidth=Math.max(ctx.measureText('mph').width,ctx.measureText(state.pressureUnit).width),gap=.007*width;ctx.restore();
  sections.forEach((section,index)=>{
    const col=columns[index],color=index?state.ownerAccent:state.accent;
    fittedText(ctx,index?'My estimate':'Official estimate',{x:col.x,y:layout.headerBaseline-labelHeight,width:col.width,height:labelHeight},{size:labelSize,baseline:layout.headerBaseline,color:index?state.ownerAccent:MUTED});
    for(const [value,unit,baseline] of [[section.wind?section.wind.mph.toFixed(1):'—','mph',layout.windBaseline],[section.pressure===null?'—':section.pressure.toFixed(1),state.pressureUnit,layout.pressureBaseline]]){
      const result=fittedText(ctx,value,{x:col.x,y:baseline-numberSize,width:col.width-unitWidth-gap,height:numberSize*1.2},{size:numberSize,baseline,color,face:'600'});
      fittedText(ctx,unit,{x:result.right+gap,y:baseline-unitSize,width:unitWidth,height:unitSize*1.3},{size:unitSize,baseline});
    }
    fittedText(ctx,section.wind?`${section.wind.knots.toFixed(1)} kt`:'Not provided',{x:col.x,y:layout.ktBaseline-labelHeight,width:col.width,height:labelHeight},{size:.014*width*Math.sqrt(fit),baseline:layout.ktBaseline});
    if(section.pressure===null)fittedText(ctx,'Not provided',{x:col.x,y:layout.pressureBaseline+.008*width*fit,width:col.width,height:.02*width*fit},{size:.014*width*Math.sqrt(fit)});
  });
  ctx.restore();return layout;
}
