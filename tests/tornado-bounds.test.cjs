const {test}=require('node:test'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
const model=import(pathToFileURL(path.join(__dirname,'../tornado-bounds-model.js')).href);
test('one upper confidence controls the position within the bounds',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 assert.equal(calc(200,250,50).estimate,212.5);
 assert.ok(Math.abs(calc(200,250,80).estimate-232)<1e-10);
 assert.ok(Math.abs(calc(200,250,20).estimate-202)<1e-10);
 assert.equal(calc(200,250,80).lowerConfidence,20);
});
test('zero weights, zero wind, equal bounds and decimals remain valid',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 assert.equal(calc(200,250,100).estimate,250);assert.equal(calc(200,250,0).estimate,200);
 assert.equal(calc(0,0,75).estimate,0);assert.equal(calc(225,225,80).estimate,225);
 assert.ok(Math.abs(calc('200.5','250.5','80').estimate-232.5)<1e-10);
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
 assert.equal(calc(200,250,25).estimate,203.125);
 assert.equal(calc(200,250,75).estimate,228.125);
 assert.equal(calc(200,250,50,'smooth').estimate,225);
 assert.ok(Math.abs(calc(200,250,80,'smooth').estimate-244.8)<1e-10);
 assert.equal(calc(200,250,80,'linear').estimate,240);
 assert.throws(()=>calc(200,250,80,'unknown'));
});
test('incomplete inputs, invalid ranges and invalid confidence are rejected',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 for(const args of [[250,200,50],[-1,200,50],[200,250,-1],[200,250,101],['',250,50],[200,Infinity,50],[200,250,null],[200,250,'']])assert.throws(()=>calc(...args));
});
