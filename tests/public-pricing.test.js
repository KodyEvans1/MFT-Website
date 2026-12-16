'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
test('No unverified or non-bio prices are published in generated pages',()=>{
 const root=path.join(__dirname,'../dist');
 const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
 const violations=[];
 for(const file of walk(root).filter(f=>f.endsWith('.html'))){
  const h=fs.readFileSync(file,'utf8');
  if(/(?:\$|&#36;|&#x24;)\s*\d|data-care-price\s*=/i.test(h))violations.push(path.relative(root,file));
 }
 assert.deepEqual(violations,[]);
});
