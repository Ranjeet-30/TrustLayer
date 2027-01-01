const test=require("node:test"), assert=require("node:assert/strict");
const validate=new Function(require("node:fs").readFileSync("apps/web/src/media/validate.js","utf8")+";return fileSizeError")();
for(const [type,mb] of [["image/jpeg",30],["image/png",30],["image/webp",30],["video/mp4",100],["video/webm",100],["application/pdf",25]]){
  test(type,()=>{
    const check=size=>validate({type,size,name:"test"});
    assert.ok(check(0));
    assert.equal(check(mb*1e6),"");
    assert.ok(check(mb*1e6+1));
  });
}
