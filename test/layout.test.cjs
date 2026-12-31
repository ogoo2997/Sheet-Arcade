'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const layout=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/layout.js'),'utf8')+'\nledgerLayout');

test('coded cells stay square from laptop to ultra-wide displays',()=>{
  for(const board of [null,{w:8,h:8},{w:15,h:15},{w:9,h:10}]){
    const n=board?.w||9,limit=n===15?38:46;
    const data=[63,104,114,91,...Array(n).fill(limit),64,64,62,126,80];
    for(const [w,h] of [[1280,486],[1920,846],[2560,846],[3840,1926]]){
      const {cols,rh,fit,needed}=layout(w,h,data,board,false,true);
      assert.ok(cols.slice(6,6+n).every(width=>width===rh));
      assert.ok(rh<=limit&&rh>=22);
      assert.equal(cols[5],91);
      assert.equal(cols[6+n],64);
      assert.ok(needed*fit<=w);
    }
    assert.deepEqual(layout(1920,846,data,board,false,true),layout(3840,846,data,board,false,true));
  }
});

test('inventory and quantity columns keep their assigned widths in fullscreen',()=>{
  for(const report of [true,false]){
    const data=report?[78,117,129,102,77,77,77,77,88,85,151,82]:[75,104,116,...Array(8).fill(82),84,86];
    const normal=layout(1920,846,data,null,report,false);
    const full=layout(3840,1926,data,null,report,false);
    assert.deepEqual([...full.cols.slice(2,-1)],data);
    assert.equal(normal.needed*normal.fit,full.needed*full.fit);
    assert.ok(full.fit<=1.15);
  }
});
