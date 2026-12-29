// Isolated integration tests. The real verifier is replaced only in this process.
const test=require("node:test"),assert=require("node:assert/strict");
const {OAuth2Client}=require("google-auth-library");
const id="123456-test.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_ID=id;
process.env.DB_PATH=":memory:";
process.env.PORT="0";
const app=require("express").application;
const listen=app.listen;
let server;
app.listen=function(...args){server=listen.apply(this,args);return server};
require("./server.js");
test("Google, senha, vínculo e isolamento de estantes",async t=>{
  t.after(()=>server.close());
  const root="http://127.0.0.1:"+server.address().port;
  let claims,cookies={};
  t.mock.method(OAuth2Client.prototype,"verifyIdToken",async opts=>{
    assert.equal(opts.audience,id);
    if(opts.idToken!=="fixture")throw Error();
    return {getPayload:()=>claims};
  });
  async function call(path,body,expected=200,method=body?"POST":"GET"){
    const r=await fetch(root+path,{method,headers:{"Content-Type":"application/json",Cookie:Object.values(cookies).join("; ")},body:JSON.stringify(body)});
    assert.equal(r.status,expected,path);
    for(const h of r.headers.getSetCookie())cookies[h.split("=")[0]]=h.split(";")[0];
    return r;
  }
  const email="reader@example.org",password="test-pass";
  await call("/account",{email,password,register:true});
  await call("/data",{email,version:0,data:{books:["Livro"]}},200,"PUT");
  await call("/data",undefined,200,"DELETE");
  const auth="/auth/google",token={credential:"fixture"};
  async function prepare(){
    const config=await (await call(auth)).json();
    claims={email,sub:"abc",nonce:config.nonce,email_verified:true};
  }
  await prepare();
  await call(auth,{credential:"invalid"},401);
  claims.email_verified=false;
  await call(auth,token,401);
  claims.email_verified=true;
  await call(auth,token,409);
  claims.nonce="wrong";
  await call(auth,token,401);
  await call("/account",{email,password});
  await prepare();
  claims.email="other@example.org";
  await call(auth,{...token,link:true},403);
  claims.email=email;
  await call(auth,{...token,link:true});
  await call("/data",undefined,200,"DELETE");
  await prepare();
  await call(auth,token);
  assert.deepEqual(JSON.parse((await (await call("/data")).json()).data).books,["Livro"]);
  await call("/data",undefined,200,"DELETE");
  await prepare();
  claims.email="new@example.org";claims.sub="xyz";
  await call(auth,token);
  assert.equal((await (await call("/data")).json()).data,null);
  await call("/data",undefined,200,"DELETE");
  await call("/account",{email:claims.email,password},401);
});
