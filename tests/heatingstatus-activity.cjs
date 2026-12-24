const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let tile,watched;const states={};const c={retoon:{state:id=>states[id]||null,watch(ids){watched=[...ids]},tile(fn){tile=fn},update(){}},setInterval(){throw Error('GIF must not use JavaScript animation timers')}};
vm.createContext(c);vm.runInContext(fs.readFileSync('heatingstatus/main.js','utf8'),c);
function set(h,w,r,mode){for(const [id,value] of [['toon.heating_active',h],['toon.hot_water_active',w],['toon.heat_request',r],['toon.boiler_connection',mode]])states[id]=value===null?null:{state:typeof value==='boolean'?(value?'on':'off'):value};}
for(const mode of ['OpenTherm','On/off',null])for(const h of [true,false,null])for(const w of [true,false,null])for(const r of [true,false,null]){
 set(h,w,r,mode);const expected=h===true?'heating':w===true?'hotWater':r===true?'heatRequest':h===false&&w===false||mode==='On/off'&&r===false?'idle':'unknown';assert(vm.runInContext('status()===statuses.'+expected,c));
}
function render(settings={},w=300,h=100){const images=[],icons=[];tile({width:w,height:h,set(){},text(){},icon(i,o){icons.push(o)},image(o){images.push(o)}},{settings});return {images,icons};}
set(true,false,true,'OpenTherm');assert.equal(render().images[0].file,'activity.gif');assert.equal(render({animateActive:false}).images.length,0);assert.equal(render({},100,48).images.length,0);
for(const h of [56,80,96,152,200]){const r=render({iconOnly:true},200,h);assert(r.images.length===1);assert(h/2+r.images[0].y+2<=h);}
set(false,false,false,'OpenTherm');assert.equal(render().images.length,0);
set(null,null,false,'OpenTherm');assert.equal(render().images.length,0);
assert(watched.includes('toon.boiler_connection'));
const m=JSON.parse(fs.readFileSync('heatingstatus/manifest.json','utf8'));assert.equal(m.api,18);assert(m.cardSettings.some(x=>x.key==='animateActive'&&x.default===true));
const gif=fs.readFileSync('heatingstatus/activity.gif');assert.equal(gif.subarray(0,6).toString(),'GIF89a');assert.equal(gif.readUInt16LE(6),16);assert.equal(gif.readUInt16LE(8),4);
console.log('ok: 81 tri-state/connection cases, on/off fallback, GIF only when active, per-card disable and small-card bounds');
