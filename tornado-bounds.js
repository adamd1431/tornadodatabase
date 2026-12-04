import {calculateTornadoBounds} from './tornado-bounds-model.js?v=1';
const $=id=>document.getElementById(id),form=$('boundsForm');
const number=value=>new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(value);
function render(){
  try{
    const result=calculateTornadoBounds($('lower').value,$('upper').value,$('lowerConfidence').value,$('upperConfidence').value);
    $('estimate').textContent=result.estimate.toFixed(1);$('error').hidden=true;$('resultDetails').hidden=false;
    $('lowerLabel').textContent=`${number(result.lower)} mph`;$('upperLabel').textContent=`${number(result.upper)} mph`;
    $('lowerShare').textContent=`${number(result.lowerShare*100)}%`;$('upperShare').textContent=`${number(result.upperShare*100)}%`;
    $('rangeMarker').style.left=`${result.lower===result.upper?50:result.upperShare*100}%`;
    $('rangeGraphic').setAttribute('aria-label',`${result.estimate.toFixed(1)} mph between ${number(result.lower)} and ${number(result.upper)} mph`);
    $('equation').textContent=`(${number(result.lower)} × ${number(result.lowerConfidence)} + ${number(result.upper)} × ${number(result.upperConfidence)}) ÷ ${number(result.lowerConfidence+result.upperConfidence)} = ${result.estimate.toFixed(1)} mph`;
  }catch(error){$('estimate').textContent='—';$('resultDetails').hidden=true;$('error').textContent=error.message;$('error').hidden=false;}
}
for(const side of ['lower','upper']){
  $(side+'Slider').addEventListener('input',()=>{$(side+'Confidence').value=$(side+'Slider').value;});
  $(side+'Confidence').addEventListener('input',()=>{if($(side+'Confidence').value!=='')$(side+'Slider').value=$(side+'Confidence').value;});
}
form.addEventListener('input',render);form.addEventListener('submit',event=>{event.preventDefault();render();});
form.addEventListener('reset',()=>setTimeout(render,0));render();
