const {test}=require('node:test'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
const model=import(pathToFileURL(path.join(__dirname,'../tornado-bounds-model.js')).href);
test('one upper confidence controls the position within the bounds',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 assert.ok(Math.abs(calc(200,250,50).estimate-217.3333611563657)<1e-10);
 assert.ok(Math.abs(calc(200,250,80).estimate-231.99051584136316)<1e-10);
 assert.ok(Math.abs(calc(200,250,20).estimate-201.9787812320309)<1e-10);
 assert.equal(calc(200,250,80).lowerConfidence,20);
});
test('zero weights, zero wind, equal bounds and decimals remain valid',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 assert.equal(calc(200,250,100).estimate,235);assert.equal(calc(200,250,0).estimate,200);
 assert.equal(calc(0,0,75).estimate,0);assert.equal(calc(225,225,80).estimate,225);
 assert.ok(Math.abs(calc('200.5','250.5','80').estimate-232.49051584136316)<1e-10);
});
test('soft saturation stays monotonic and preserves the comparison curves',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 let previous=200;
 for(let c=0;c<=100;c++){
   const point=calc(200,250,c);
   assert.ok(point.estimate>=previous&&point.estimate<=250);
   assert.ok(Math.abs(point.lowerShare+point.upperShare-1)<1e-12);
   if(c>0)assert.ok(point.estimate>previous);
   previous=point.estimate;
 }
 assert.ok(Math.abs(calc(200,250,60).upperShare-.4663570299389327)<1e-12);
 assert.equal(calc(200,250,50,'smooth').estimate,225);
 assert.ok(Math.abs(calc(200,250,80,'smooth').estimate-244.8)<1e-10);
 assert.equal(calc(200,250,80,'linear').estimate,240);
 assert.throws(()=>calc(200,250,80,'unknown'));
});
test('moderate and high confidence have a larger gap while retaining the soft endpoint',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 const moderate=calc(200,250,50),high=calc(200,250,80);
 assert.ok(high.upperShare-moderate.upperShare>.28);
 assert.ok(moderate.upperShare<.40179844579718804);
 assert.ok(high.upperShare>.5984147852306829);
 assert.ok(Math.abs(calc(200,250,100).upperShare-.7)<1e-12);
});
test('confidence is downscaled smoothly without a plateau at 70 percent input',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 for(let c=1;c<=100;c++){
   const point=calc(200,250,c);
   assert.ok(point.upperShare<c/100);
   assert.ok(point.upperShare<=.7+1e-12);
 }
 assert.ok(Math.abs(calc(200,250,100).upperShare-.7)<1e-12);
 assert.ok(calc(200,250,99.9).estimate<calc(200,250,100).estimate);
 assert.ok(calc(200,250,100).estimate-calc(200,250,99).estimate<calc(200,250,51).estimate-calc(200,250,50).estimate);
});
test('incomplete inputs, invalid ranges and invalid confidence are rejected',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 for(const args of [[250,200,50],[-1,200,50],[200,250,-1],[200,250,101],['',250,50],[200,Infinity,50],[200,250,null],[200,250,'']])assert.throws(()=>calc(...args));
});
