import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=(await readFile(new URL("../worker.js",import.meta.url),"utf8")).replace("./modules/teacher.mjs",new URL("../modules/teacher.mjs",import.meta.url).href);
const resolved = source.replace(/(["'])(\.\/modules\/[^"']+)\1/g, (_,q,p)=>q+new URL("../"+p.slice(2),import.meta.url).href+q);
const worker=(await import("data:text/javascript;base64,"+Buffer.from(resolved).toString("base64"))).default;
test("Pi verification contract",async()=>{
 const original=globalThis.fetch;
 try{
 for(const [origin,token,mode,status,callsExpected] of [
 ["https://other.test","Bearer fake-test-token-123","ok",403,0],
 ["https://example.test","","ok",401,0],
 ["https://example.test","Bearer fake-test-token-123","denied",401,1],
 ["https://example.test","Bearer fake-test-token-123","invalid",502,1],
 ["https://example.test","Bearer fake-test-token-123","ok",200,1],
 ["https://example.test","Bearer fake-test-token-123","error",502,1]
 ]){
 let calls=0;
 globalThis.fetch=async(url,opts)=>{calls++;assert.equal(url,"https://api.minepi.com/v2/me");assert.equal(opts.headers.Authorization,token);if(mode==="error")throw Error("fake");return Response.json(mode==="invalid"?{}:{uid:"fake-uid",username:"fake-user"},{status:mode==="denied"?401:200});};
 const res=await worker.fetch(new Request("https://worker.test/api/pi/verify",{method:"POST",headers:{Origin:origin,Authorization:token}}),{ALLOWED_ORIGINS:"https://example.test"});
 assert.equal(res.status,status);assert.equal(calls,callsExpected);
 if(status===200){const data=await res.json();assert.equal(data.verified,true);assert.equal(data.user.uid,"fake-uid");assert.equal(JSON.stringify(data).includes(token),false);}
 }
 }finally{globalThis.fetch=original;}
});
test("Pi rejects explicit credential denial and keeps upstream outage distinct", async () => {
  const original = globalThis.fetch;
  const token = "Bearer synthetic-test-token";
  try {
    for (const [upstreamStatus, status, code] of [
      [401, 401, "PI_AUTH_REJECTED"],
      [403, 401, "PI_AUTH_REJECTED"],
      [302, 502, "PI_UPSTREAM_UNAVAILABLE"],
      [429, 502, "PI_UPSTREAM_UNAVAILABLE"],
      [500, 502, "PI_UPSTREAM_UNAVAILABLE"],
      [503, 502, "PI_UPSTREAM_UNAVAILABLE"],
    ]) {
      let requests = 0;
      globalThis.fetch = async (destination, options) => {
        requests++;
        assert.equal(destination, "https://api.minepi.com/v2/me");
        assert.equal(options.redirect, "manual");
        assert.equal(options.headers.Authorization, token);
        return new Response('{"uid":"never-trust-error-payload"}', {
          status: upstreamStatus,
          headers: upstreamStatus === 302 ? { Location: "https://example.invalid/never-follow" } : {},
        });
      };
      const res = await worker.fetch(new Request("https://worker.test/api/pi/verify", {
        method: "POST",
        headers: { Authorization: token, Origin: "https://example.test" },
      }), { ALLOWED_ORIGINS: "https://example.test" });
      assert.equal(res.status, status);
      assert.equal(requests, 1);
      const body = await res.json();
      assert.equal(body.code, code);
      assert.equal(body.verified, undefined);
      assert.equal(body.user, undefined);
    }
  } finally {
    globalThis.fetch = original;
  }
});

test("Memory does not use KV or follow redirects from Pi identity", async () => {
  const original = globalThis.fetch;
  let requests = 0;
  let accesses = 0;
  const token = "Bearer synthetic-test-token";
  try {
    globalThis.fetch = async (destination, options) => {
      requests++;
      assert.equal(destination, "https://api.minepi.com/v2/me");
      assert.equal(options.redirect, "manual");
      assert.equal(options.headers.Authorization, token);
      return new Response('{"uid":"must-not-read"}', {
        status: 302, headers: { Location: "https://example.invalid/never-follow" },
      });
    };
    const recordAccess = async () => { accesses++; throw new Error("Unexpected KV access"); };
    const res = await worker.fetch(new Request("https://worker.test/api/memory", {
      method: "POST",
      headers: { Authorization: token, Origin: "https://example.test", "Content-Type": "application/json" },
      body: JSON.stringify({ action: "read", consent: true }),
    }), { ALLOWED_ORIGINS: "https://example.test", MEMORY_KV: { get: recordAccess, put: recordAccess, delete: recordAccess } });
    assert.equal(res.status, 502);
    assert.equal(requests, 1);
    assert.equal(accesses, 0);
  } finally {
    globalThis.fetch = original;
  }
});
