const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let now=Date.parse('2026-01-02T12:00:00Z'),fail=false;
class Clock extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
const settings={entity:'weather.example'};
const c={Date:Clock,setTimeout(){return 1},clearTimeout(){},retoon:{settings,state(){return {state:'sunny',attributes:{temperature_unit:'°C'}}},watch(){},tile(){},screen(){},update(){},onSettings(){},call(service,data){return fail?Promise.reject(Error('offline')):Promise.resolve({[data.entity_id]:{forecast:[{datetime:'2026-01-02',temperature:8,templow:3}]}})}}};
vm.createContext(c);vm.runInContext(fs.readFileSync('buienradarweer/main.js','utf8'),c);
(async()=>{
 for(let i=0;i<6;i++)await Promise.resolve();assert.equal(vm.runInContext('forecastDays().length',c),1);
 fail=true;await vm.runInContext('loadForecast(forecastGeneration)',c);assert.equal(vm.runInContext('forecastDays().length',c),1);assert.equal(vm.runInContext('forecastStale',c),true);
 now+=6*3600000+1;assert.equal(vm.runInContext('forecastDays().length',c),0);
 fail=false;now-=6*3600000;await vm.runInContext('loadForecast(forecastGeneration)',c);assert.equal(vm.runInContext('forecastStale',c),false);
 settings.entity='weather.another';vm.runInContext('follow()',c);assert.equal(vm.runInContext('forecast.length',c),0);assert.equal(vm.runInContext('forecastLoadedAt',c),0);
 console.log('ok: retain marked forecast on error, expire at six hours, recovery and source reset');
})().catch(e=>{console.error(e);process.exitCode=1;});
