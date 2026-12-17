const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const js=fs.readFileSync(require.resolve('../src/assets/mft-analytics.js'),'utf8');
const url='?utm_source=google&utm_medium=cpc&utm_campaign_id=24362234053&utm_adgroup_id=207889391264&utm_creative_id=828070239103&gclid=private-canary&email=private-canary';
function storage(){
 const m=new Map();
 return {setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k)??null,removeItem:k=>m.delete(k)};
}
function visit(search,localStorage=storage(),sessionStorage=storage()){
 const sent=[],window={addEventListener(){}};
 const document={currentScript:{dataset:{mftPageKey:'0123456789abcdef',mftHandoffEndpoint:'https://ops.mft.care/api/marketing/attribution'}},
  readyState:'loading',visibilityState:'visible',getElementById:()=>null,addEventListener(){},cookie:''};
 vm.runInNewContext(js,{window,document,localStorage,sessionStorage,navigator:{},location:{origin:'https://www.mft.care',search},URL,URLSearchParams,setTimeout(){},
 crypto:{getRandomValues(){},randomUUID:()=> 'e8338798-f9e4-40aa-8003-331b8a7a661f'},
 fetch:(endpoint,opts)=>{assert.equal(endpoint,document.currentScript.dataset.mftHandoffEndpoint);sent.push(JSON.parse(opts.body));return Promise.resolve({ok:true})}});
 return {localStorage,sessionStorage,choice:window.MFTAnalyticsConsent,exit(){window.MFTSchedulingMeasurement.track(['simplepractice_exit'],'body');return sent.at(-1)}};
}
test('only permitted ad combinations survive navigation and denial stops measurement',()=>{
 const v=visit(url);assert.equal(v.exit(),undefined);v.choice.grant();
 const out=v.exit();assert.equal(out.adGroupId,'207889391264');assert.equal(out.creativeId,'828070239103');
 assert.ok(!JSON.stringify(out).includes('canary'));
 const next=visit('',v.localStorage,v.sessionStorage);assert.equal(next.exit().creativeId,out.creativeId);
 next.choice.deny();assert.equal(visit(url,v.localStorage,v.sessionStorage).exit(),undefined);
});
test('older consent, unknown ads and repeated keys retain campaign only',()=>{
 const prev=storage();prev.setItem('mft.analytics.consent.v5','granted');
 const old=visit(url,prev).exit();assert.equal(old.campaignId,'24362234053');assert.equal(old.creativeId,undefined);
 for(const q of [url+'&utm_creative_id=828070239103',url.replace('828070239103','828024611259'),url.replace('207889391264','invalid')]){
  const v=visit(q);v.choice.grant();const o=v.exit();assert.equal(o.campaignId,'24362234053');assert.equal(o.adGroupId,undefined);assert.equal(o.creativeId,undefined);
 }
});
