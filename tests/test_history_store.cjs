const test = require("node:test"), assert = require("node:assert/strict");
const code = require("node:fs").readFileSync("apps/web/src/history-store.js","utf8");
const createStore = new Function(code+";return createHistoryStore")();
function profile(){
  const data = new Map();
  return ()=>({getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
}
function image(n){return {name:n+".jpg",date:new Date().toISOString(),scores:[40,20,40],frames:[]};}
test("reopen, separate profile and clear",()=>{
 const p=profile(), first=createStore(p);
 first.add(image(1));
 const reopened=createStore(p);
 assert.equal(reopened.read()[0].name,"1.jpg");
 assert.deepEqual(createStore(profile()).read(),[]);
 reopened.remove();
 assert.deepEqual(first.read(),[]);
});
test("10 recent summaries, one deletion",()=>{
 const p=profile(), s=createStore(p);
 for(let i=1;i<=12;i++)s.add(image(i));
 assert.equal(s.read().length,10);
 assert.equal(s.read()[0].name,"12.jpg");
 s.remove(s.read()[0].scanId);
 assert.equal(createStore(p).read()[0].name,"11.jpg");
});
test("PDF and video summaries omit sensitive payloads",()=>{
 const p=profile(), s=createStore(p);
 s.add({...image(1),frames:[{preview:"PRIVATE"}],ticket:"PRIVATE",truthscan:{label:"Real",score:23,notes:["PRIVATE"]}});
 s.add({kind:"pdf",date:new Date().toISOString(),name:"receipt.pdf",pages:[{math:{matches:false},text:"PRIVATE"}],count:1});
 const rows=createStore(p).read();
 assert.equal(rows[0].discrepancies,1);assert.equal(rows[1].kind,"video");
 assert.ok(!p().getItem(s.key).includes("PRIVATE"));
});
test("denied storage keeps a temporary report",()=>{
 const s=createStore(()=>{throw Error("denied")});
 s.add(image(4));assert.equal(s.read().length,1);assert.ok(s.temporary);
});
test("late frame results update saved summaries without restoring deleted scans",()=>{
 const p=profile(), store=createStore(p), row={...image(5),frames:[{}]};
 store.add(row);
 row.frameReview={label:"Real",score:10,notes:["PRIVATE"]};
 const live=new Map([[row.scanId,row]]);
 store.refresh(live);
 assert.equal(createStore(p).read()[0].frameReview.label,"Real");
 assert.ok(!p().getItem(store.key).includes("PRIVATE"));
 store.remove(row.scanId);
 store.refresh(live);
 assert.deepEqual(store.read(),[]);
});
