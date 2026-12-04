import {calculateTornadoBounds} from './tornado-bounds-model.js?v=3';
const $=id=>document.getElementById(id),form=$('boundsForm');
const number=value=>new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(value);
function drawGraph(result){
  const equal=result.lower===result.upper, x=result.upperConfidence*3.6,y=equal?100:(1-result.upperShare)*200;
  const path=Array.from({length:101},(_,confidence)=>{
    const point=calculateTornadoBounds(result.lower,result.upper,confidence,result.curve);
    return `${confidence?'L':'M'}${confidence*3.6},${equal?100:(1-point.upperShare)*200}`;
  }).join(' ');
  $('confidencePath').setAttribute('d',path);
  $('linearReference').setAttribute('d',equal?'M0 100H360':'M0 200L360 0');
  $('linearReference').style.display=result.curve==='smooth'&&!equal?'':'none';
  $('confidenceGuide').setAttribute('d',`M${x} 200V${y}H0`);
  $('confidencePoint').setAttribute('cx',x);$('confidencePoint').setAttribute('cy',y);
  $('chartHigh').textContent=equal?'':number(result.upper);$('chartMid').textContent=number(result.lower+(result.upper-result.lower)/2);$('chartLow').textContent=equal?'':number(result.lower);
  $('confidenceGraph').setAttribute('aria-label',`${result.curve==='smooth'?'Nonlinear S-curve':'Straight-line curve'}: ${number(result.upperConfidence)}% confidence gives ${result.estimate.toFixed(1)} mph. Bounds ${number(result.lower)}–${number(result.upper)} mph.`);
  $('chartCaption').textContent=equal?'Equal bounds: the estimate stays constant at every confidence.':result.curve==='smooth'?'Solid teal: S-curve. Dashed gray: straight-line comparison. The dot follows your confidence.':'The dot shows your confidence on the straight-line curve.';
}
function render(){
  try{
    const result=calculateTornadoBounds($('lower').value,$('upper').value,$('upperConfidence').value,$('confidenceCurve').value);
    $('estimate').textContent=result.estimate.toFixed(1);$('error').hidden=true;$('resultDetails').hidden=false;
    $('lowerLabel').textContent=`${number(result.lower)} mph`;$('upperLabel').textContent=`${number(result.upper)} mph`;
    $('lowerShare').textContent=`${number(result.lowerShare*100)}%`;$('upperShare').textContent=`${number(result.upperShare*100)}%`;
    $('rangeMarker').style.left=`${result.lower===result.upper?50:result.upperShare*100}%`;
    $('rangeGraphic').setAttribute('aria-label',`${result.estimate.toFixed(1)} mph between ${number(result.lower)} and ${number(result.upper)} mph`);
    const c=result.upperConfidence/100;
    $('equation').textContent=`c = ${Number(result.upperConfidence)} / 100 = ${c}\n${result.curve==='smooth'?'w = c²(3 − 2c)':'w = c'} = ${Number(result.upperShare.toFixed(6))}\n${number(result.lower)} + (${number(result.upper)} − ${number(result.lower)}) × w = ${result.estimate.toFixed(1)} mph`;
    $('method').textContent=result.curve==='smooth'?'Smooth weighting uses w = c²(3 − 2c), where c is confidence ÷ 100. Estimate = lower + (upper − lower) × w. This is a chosen weighting curve, not a calibrated relationship between confidence and tornado winds.':'Straight-line weighting uses w = confidence ÷ 100. Estimate = lower + (upper − lower) × w.';
    drawGraph(result);
  }catch(error){$('estimate').textContent='—';$('resultDetails').hidden=true;$('error').textContent=error.message;$('error').hidden=false;}
}
$('upperSlider').addEventListener('input',()=>{$('upperConfidence').value=$('upperSlider').value;});
$('upperConfidence').addEventListener('input',()=>{if($('upperConfidence').value!=='')$('upperSlider').value=$('upperConfidence').value;});
form.addEventListener('input',render);form.addEventListener('submit',event=>{event.preventDefault();render();});
form.addEventListener('reset',()=>setTimeout(render,0));render();
