const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let now=Date.parse('2026-01-02T12:00:00Z'),updates=0,event,minute;let st={state:'10',value:10,unit:'W',name:'Meter'},ids=[];
class Clock extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
const c={Date:Clock,setTimeout(){return 1},setInterval(fn){minute=fn},retoon:{settings:{},state(){return st},watch(v,fn){ids=[...v];event=fn},tile(){},screen(){},onSettings(){},update(){updates++},call(){throw Error('no history calls for current value card')}}};vm.createContext(c);vm.runInContext(fs.readFileSync('meter-studio/main.js','utf8'),c);
vm.runInContext("seen.set('sensor.example',Date.now());flush()",c);const baseline=updates;
event();assert.equal(updates,baseline);st={...st,attributes:{token:'changed'}};event();assert.equal(updates,baseline);
st={...st,state:'11',value:11};event();assert.equal(updates,baseline+1);
const after=updates;for(let i=0;i<65;i++){now+=60000;minute();}assert.equal(updates,after);assert(ids.includes('sensor.example'));assert(vm.runInContext("seen.has('sensor.example')",c));
console.log('ok: no minute redraw for stable meters, changed values redraw, watches survive an hour, no history calls');
