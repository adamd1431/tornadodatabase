const {test}=require('node:test'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
const model=import(pathToFileURL(path.join(__dirname,'../tornado-bounds-model.js')).href);
test('equal weights use the midpoint; confidence pulls toward the selected value',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 assert.equal(calc(200,250,50,50).estimate,225);
 assert.equal(calc(200,250,20,80).estimate,240);
 assert.equal(calc(200,250,80,20).estimate,210);
 assert.equal(calc(200,250,40,10).estimate,210);
});
test('zero weights, zero wind, equal bounds and decimals remain valid',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 assert.equal(calc(200,250,0,50).estimate,250);assert.equal(calc(200,250,50,0).estimate,200);
 assert.equal(calc(0,0,25,75).estimate,0);assert.equal(calc(225,225,40,80).estimate,225);
 assert.equal(calc('200.5','250.5','20','80').estimate,240.5);
});
test('incomplete inputs, invalid ranges and undefined total weights are rejected',async()=>{
 const {calculateTornadoBounds:calc}=await model;
 for(const args of [[250,200,50,50],[-1,200,50,50],[200,250,0,0],[200,250,-1,50],[200,250,50,101],['',250,50,50],[200,Infinity,50,50],[200,250,null,50]])assert.throws(()=>calc(...args));
});
