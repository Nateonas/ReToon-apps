const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let state=null,tile,event,updates=0;const tasks=[];
const c={setTimeout(fn){tasks.push(fn);return tasks.length},clearTimeout(){},retoon:{state(){return state},tile(fn){tile=fn},screen(){},onSettings(){},watch(ids,fn){event=fn},update(){updates++}}};
vm.runInNewContext(fs.readFileSync('snapshotcamera/main.js','utf8'),c);
function render(){const images=[],texts=[];function area(w,h){return {width:w,height:h,set(){},box(o){return area(o.w,o.h)},text(s){texts.push(s)},icon(){},image(o){images.push(o)},onClick(){}};}tile(area(400,200),{settings:{camera1:'camera.example',name1:'Front',every:5}});while(tasks.length)tasks.shift()();return {images,texts};}
let d=render();assert.equal(d.images.length,0);assert(d.texts.some(s=>s.includes('Controleer camerakeuze')));
const before=updates;state={name:'Front',state:'idle',get attributes(){throw Error('must not inspect camera credentials')}};event();assert(updates>before);assert.equal(render().images.length,1);
state={name:'Front',state:'unavailable'};event();d=render();assert.equal(d.images.length,0);assert(d.texts.includes('Camera niet beschikbaar'));
state={name:'Front',state:'unknown'};event();assert.equal(render().images.length,0);
state={name:'Front',state:'idle'};event();assert.equal(render().images.length,1);
console.log('ok: missing/unknown/unavailable camera, named camera arrival and recovery, no credential reads');
