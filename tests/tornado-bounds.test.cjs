const {test}=require('node:test'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
const model=import(pathToFileURL(path.join(__dirname,'../tornado-bounds-model.js')).href);
test('one upper confidence controls the position within the bounds',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 assert.ok(Math.abs(calc(200,250,50).estimate-221.33883476483186)<1e-10);
 assert.ok(Math.abs(calc(200,250,80).estimate-237.88854381999832)<1e-10);
 assert.ok(Math.abs(calc(200,250,20).estimate-207.2360679774998)<1e-10);
 assert.equal(calc(200,250,80).lowerConfidence,20);
});
test('zero weights, zero wind, equal bounds and decimals remain valid',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 assert.equal(calc(200,250,100).estimate,250);assert.equal(calc(200,250,0).estimate,200);
 assert.equal(calc(0,0,75).estimate,0);assert.equal(calc(225,225,80).estimate,225);
 assert.ok(Math.abs(calc('200.5','250.5','80').estimate-238.38854381999832)<1e-10);
});
test('upward curve stays bounded and monotonic with increasingly steep increments',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 let previous=200,previousStep=0;
 for(let c=0;c<=100;c++){
   const point=calc(200,250,c);
   assert.ok(point.estimate>=previous&&point.estimate<=250);
   assert.ok(Math.abs(point.lowerShare+point.upperShare-1)<1e-12);
   const step=point.estimate-previous;
   assert.ok(step>=previousStep-1e-10);previousStep=step;
   previous=point.estimate;
 }
 assert.equal(calc(200,250,25).estimate,209.375);
 assert.ok(Math.abs(calc(200,250,75).estimate-234.98797632095823)<1e-10);
 assert.equal(calc(200,250,50,'smooth').estimate,225);
 assert.ok(Math.abs(calc(200,250,80,'smooth').estimate-244.8)<1e-10);
 assert.equal(calc(200,250,80,'linear').estimate,240);
 assert.throws(()=>calc(200,250,80,'unknown'));
});
test('every interior confidence gives more upper influence than the previous pure power curve',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 for(let c=1;c<100;c++){
   const point=calc(200,250,c),previous=200+50*(c/100)**1.5;
   assert.ok(point.estimate>previous);
   assert.ok(point.estimate<calc(200,250,c,'linear').estimate);
 }
});
test('incomplete inputs, invalid ranges and invalid confidence are rejected',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 for(const args of [[250,200,50],[-1,200,50],[200,250,-1],[200,250,101],['',250,50],[200,Infinity,50],[200,250,null],[200,250,'']])assert.throws(()=>calc(...args));
});
