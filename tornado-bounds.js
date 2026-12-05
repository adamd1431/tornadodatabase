import {calculateTornadoBounds} from './tornado-bounds-model.js?v=6';
const $=id=>document.getElementById(id),form=$('boundsForm');
const number=value=>new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(value);
const curveNames={upward:'Upward curve',smooth:'S-curve',linear:'Straight-line curve'};
function drawGraph(result){
  const equal=result.lower===result.upper, x=result.upperConfidence*3.6,y=equal?100:(1-result.upperShare)*200;
  const path=Array.from({length:101},(_,confidence)=>{
    const point=calculateTornadoBounds(result.lower,result.upper,confidence,result.curve);
    return `${confidence?'L':'M'}${confidence*3.6},${equal?100:(1-point.upperShare)*200}`;
  }).join(' ');
  $('confidencePath').setAttribute('d',path);
  $('linearReference').setAttribute('d',equal?'M0 100H360':'M0 200L360 0');
  $('linearReference').style.display=result.curve!=='linear'&&!equal?'':'none';
  $('confidenceGuide').setAttribute('d',`M${x} 200V${y}H0`);
  $('confidencePoint').setAttribute('cx',x);$('confidencePoint').setAttribute('cy',y);
  $('chartHigh').textContent=equal?'':number(result.upper);$('chartMid').textContent=number(result.lower+(result.upper-result.lower)/2);$('chartLow').textContent=equal?'':number(result.lower);
  $('confidenceGraph').setAttribute('aria-label',`${curveNames[result.curve]}: ${number(result.upperConfidence)}% confidence gives ${result.estimate.toFixed(1)} mph. Bounds ${number(result.lower)}–${number(result.upper)} mph.`);
  $('chartCaption').textContent=equal?'Equal bounds: the estimate stays constant at every confidence.':result.curve!=='linear'?`Solid teal: ${curveNames[result.curve]}. Dashed gray: straight-line comparison. The dot follows your confidence.`:'The dot shows your confidence on the straight-line curve.';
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
    const formula={upward:'w = (c + c^(3/2)) / 2',smooth:'w = c²(3 − 2c)',linear:'w = c'}[result.curve];
    $('equation').textContent=`c = ${Number(result.upperConfidence)} / 100 = ${c}\n${formula} = ${Number(result.upperShare.toFixed(6))}\n${number(result.lower)} + (${number(result.upper)} − ${number(result.lower)}) × w = ${result.estimate.toFixed(1)} mph`;
    $('method').textContent=`${curveNames[result.curve]} weighting uses ${formula}, where c is confidence ÷ 100. Estimate = lower + (upper − lower) × w. This is a chosen weighting curve, not a calibrated relationship between confidence and tornado winds.`;
    $('curveHint').textContent=result.curve==='upward'?'Upper-bound confidence is blended equally with its 3/2-power curve for stronger influence. The curve still bends upward. At 50% confidence, it covers about 42.68% of the gap; 0% and 100% still reach the bounds.':result.curve==='smooth'?'0% uses the lower bound, 50% gives the midpoint, and 100% uses the upper bound. The S-curve changes fastest around the midpoint.':'0% uses the lower bound, 50% gives the midpoint, and 100% uses the upper bound. Each confidence step has the same effect.';
    drawGraph(result);
  }catch(error){$('estimate').textContent='—';$('resultDetails').hidden=true;$('error').textContent=error.message;$('error').hidden=false;}
}
$('upperSlider').addEventListener('input',()=>{$('upperConfidence').value=$('upperSlider').value;});
$('upperConfidence').addEventListener('input',()=>{if($('upperConfidence').value!=='')$('upperSlider').value=$('upperConfidence').value;});
form.addEventListener('input',render);form.addEventListener('submit',event=>{event.preventDefault();render();});
form.addEventListener('reset',()=>setTimeout(render,0));render();
