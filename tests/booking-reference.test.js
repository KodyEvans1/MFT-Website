'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const build=require('../src/analytics-build');
const src=fs.readFileSync(require('node:path').join(__dirname,'../src/assets/mft-analytics.js'),'utf8');
const endpoint='https://ops.mft.care/api/marketing/booking-reference';
const landing='?utm_source=google&utm_medium=cpc&utm_campaign_id=24362234053&utm_adgroup_id=207889391264&utm_creative_id=828070239103&utm_target_id=kwd-100001&gclid=DO_NOT_SEND&email=private@example.invalid';
const code='MFT-AAAAAAAA-BBBBBBBB-CCCCCCCC-DDDDDDDD';
function fixture({choice='granted',search=landing,gpc=false,endpointOverride=endpoint,fail=false}={}){
 const nodes=[],calls=[],listeners={};
 const storage=seed=>{const map=new Map(Object.entries(seed));return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),all:()=>Object.fromEntries(map)};};
 function element(tag){const x={tag,children:[],handlers:{},setAttribute(){},appendChild(e){x.children.push(e);},prepend(e){x.children.unshift(e);},remove(){x.removed=true;},addEventListener(n,f){x.handlers[n]=f;},querySelector(){return {remove(){},focus(){}};}};nodes.push(x);return x;}
 const main=element('main');const doc={currentScript:{dataset:{mftPageKey:'0123456789abcdef',mftHandoffEndpoint:'https://ops.mft.care/api/marketing/attribution',mftBookingReferenceEndpoint:endpointOverride}},readyState:'loading',referrer:'',cookie:'',getElementById:()=>null,querySelector:s=>s==='main'?main:null,querySelectorAll:()=>[],createElement:element,body:element('body'),addEventListener:(n,f)=>listeners[n]=f};
 const c={document:doc,location:{origin:'https://www.mft.care',search},navigator:{globalPrivacyControl:gpc,doNotTrack:'0'},localStorage:storage({'mft.analytics.consent.v5':choice,'mft.analytics.ad-detail.v1':'granted'}),sessionStorage:storage({}),URL,URLSearchParams,AbortController,Date,setTimeout:()=>0,addEventListener:(n,f)=>listeners[n]=f,fetch:async(url,opt)=>{calls.push({url,opt});return {ok:!fail,json:async()=>({ok:!fail,code})};}};
 c.window=c;vm.runInNewContext(src,c);listeners.DOMContentLoaded();
 return {c,main,nodes,calls,button:()=>nodes.find(x=>x.textContent==='Create optional booking reference')};
}
test('reference endpoint is separately enabled only alongside the production first-party collector',()=>{
 const env={CONTEXT:'production',SITE_INDEXING_ENABLED:'true',OPS_HANDOFF_COLLECTION_ENABLED:'true',OPS_BOOKING_REFERENCE_ENABLED:'true'};
 const html='<html><body></body></html>',routes=new Set(['/','/assessment/']);
 assert.match(build.inject(html,'/',routes,env).html,/data-mft-booking-reference-endpoint=/);
 for(const flags of [{OPS_BOOKING_REFERENCE_ENABLED:'false'},{OPS_HANDOFF_COLLECTION_ENABLED:'false'},{CONTEXT:'deploy-preview'}])assert.doesNotMatch(build.inject(html,'/',routes,{...env,...flags}).html,/data-mft-booking-reference-endpoint=/);
 assert.equal(build.inject(html,'/assessment/',routes,env).injected,false);
});
test('opt-in sends only exact allowed source IDs, never click IDs, queries or personal information',async()=>{
 const x=fixture();assert.equal(x.calls.length,0);assert.ok(x.button());await x.button().handlers.click();
 assert.equal(x.calls.length,1);const {url,opt}=x.calls[0];assert.equal(url,endpoint);assert.equal(opt.credentials,'omit');assert.equal(opt.referrerPolicy,'no-referrer');
 assert.deepEqual(JSON.parse(opt.body),{schemaVersion:1,consentVersion:'mft.booking-reference.v1',consentGranted:true,source:'google',medium:'cpc',campaignId:'24362234053',adGroupId:'207889391264',creativeId:'828070239103',targetId:'kwd-100001'});
 assert.ok(x.nodes.find(n=>n.tag==='code'&&n.textContent===code));assert.doesNotMatch(JSON.stringify(x.c.sessionStorage.all()),/kwd-100001|DO_NOT_SEND|private@example|MFT-AAAA/);
 x.c.MFTAnalyticsConsent.deny();assert.ok(x.main.children[0].removed);
});
test('declined or privacy signal and unexpected receiver do not even show reference choice',()=>{
 for(const opts of [{choice:'denied'},{gpc:true},{endpointOverride:'https://example.invalid/reference'}]){const x=fixture(opts);assert.equal(x.button(),undefined);assert.equal(x.calls.length,0);}
});
test('duplicate target, unrecognized ad, missing target or receiver error never displays a successful reference',async()=>{
 for(const opts of [{search:landing+'&utm_target_id=kwd-2'},{search:landing.replace('kwd-100001','invalid')},{search:landing.replace('828070239103','999')},{fail:true}]){
  const x=fixture(opts);if(x.button())await x.button().handlers.click();
  assert.equal(x.nodes.some(n=>n.tag==='code'&&n.textContent===code),false);
  if(!opts.fail)assert.equal(x.calls.length,0);
 }
});
