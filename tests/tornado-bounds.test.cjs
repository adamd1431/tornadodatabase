const {test}=require('node:test'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
const model=import(pathToFileURL(path.join(__dirname,'../tornado-bounds-model.js')).href);
test('one upper confidence controls the position within the bounds',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 assert.equal(calc(200,250,50).estimate,225);
 assert.equal(calc(200,250,80).estimate,240);
 assert.equal(calc(200,250,20).estimate,210);
 assert.equal(calc(200,250,80).lowerConfidence,20);
});
test('zero weights, zero wind, equal bounds and decimals remain valid',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 assert.equal(calc(200,250,100).estimate,250);assert.equal(calc(200,250,0).estimate,200);
 assert.equal(calc(0,0,75).estimate,0);assert.equal(calc(225,225,80).estimate,225);
 assert.equal(calc('200.5','250.5','80').estimate,240.5);
});
test('incomplete inputs, invalid ranges and invalid confidence are rejected',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 for(const args of [[250,200,50],[-1,200,50],[200,250,-1],[200,250,101],['',250,50],[200,Infinity,50],[200,250,null],[200,250,'']])assert.throws(()=>calc(...args));
});
