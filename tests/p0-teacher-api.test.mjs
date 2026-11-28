import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const source=(await readFile(new URL("../worker.js",import.meta.url),"utf8")).replace("./modules/teacher.mjs",new URL("../modules/teacher.mjs",import.meta.url).href);
const resolved = source.replace(/(["'])(\.\/modules\/[^"']+)\1/g, (_,q,p)=>q+new URL("../"+p.slice(2),import.meta.url).href+q);
const worker=(await import("data:text/javascript;base64,"+Buffer.from(resolved).toString("base64"))).default;
const valid={grade:5,subject:"Toán",question:"2+3",consent:true};
for(const [name,body,origin,mode,status] of [
["valid",valid,"https://example.test","ok",200],
["no consent",{...valid,consent:false},"https://example.test","ok",400],
["invalid grade",{...valid,grade:13},"https://example.test","ok",400],
["foreign origin",valid,"https://other.test","ok",403],
["empty",valid,"https://example.test","empty",502],
["provider failure",valid,"https://example.test","error",502],
["missing AI",valid,"https://example.test","missing",503]
])test(name,async()=>{
 let calls=0;
 const env={ALLOWED_ORIGINS:"https://example.test",AI_MODEL:"fake"};
 if(mode!=="missing")env.AI={run:async(_,args)=>{calls++;assert.match(args.messages[0].content,/giáo viên AI/);if(mode==="error")throw Error("fake");return {response:mode==="empty"?"":"Gợi ý: cộng hai số"};}};
 const res=await worker.fetch(new Request("https://worker.test/api/teacher",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(body)}),env);
 assert.equal(res.status,status);
 assert.equal(calls,[200,502].includes(status)?1:0);
 if(status===200)assert.equal((await res.json()).mode,"teacher");
});

test("Teacher has a bounded provider timeout and never retries automatically", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let markStarted;
  const started = new Promise((resolve) => { markStarted = resolve; });
  let calls = 0;
  const env = {
    ALLOWED_ORIGINS: "https://example.test",
    AI_MODEL: "fake",
    AI: {
      run() {
        calls++;
        markStarted();
        return new Promise(() => {});
      },
    },
  };
  const request = new Request("https://worker.test/api/teacher", {
    method: "POST",
    headers: { Origin: "https://example.test", "Content-Type": "application/json" },
    body: JSON.stringify({ grade: 4, subject: "Toán", question: "Gợi ý: 1/4 + 2/4?", consent: true, memoryConsent: false }),
  });
  let settled = false;
  const responsePromise = worker.fetch(request, env).then((response) => {
    settled = true;
    return response;
  });
  await started;
  t.mock.timers.tick(24999);
  await Promise.resolve();
  assert.equal(settled, false);
  t.mock.timers.tick(1);
  const response = await responsePromise;
  assert.equal(response.status, 504);
  assert.equal((await response.json()).code, "AI_TIMEOUT");
  assert.equal(calls, 1);
});

test("Teacher offers a labelled local hint only for the consented grade-4 fraction template", async () => {
  const template = (a, b) => `Hai phân số ${a} và ${b} có cùng mẫu số. Hãy cho một gợi ý để em tự so sánh.`;
  let calls = 0;
  const env = { ALLOWED_ORIGINS: "https://example.test", AI_MODEL: "fake", AI: {
    async run() { calls++; return { response: "Gợi ý từ mô hình" }; },
  } };
  const request = (question, fields = {}) => worker.fetch(new Request("https://worker.test/api/teacher", {
    method: "POST", headers: { Origin: "https://example.test", "Content-Type": "application/json" },
    body: JSON.stringify({ grade: 4, subject: "Toán", consent: true, question, ...fields }),
  }), env);
  for (const input of [
    template("2/7", "5/7"),
    template("2/7", "2/7").normalize("NFD"),
    "So sánh hai phân số 3/8 và 7/8.",
    "Cho em gợi ý so sánh 0 / 9 và 2 / 9?",
    "SO SÁNH 12/90 VÀ 24/90",
  ]) {
    const response = await request(input);
    assert.equal(response.status, 200);
    const { mode, answer } = await response.json();
    assert.equal(mode, "guided_local");
    assert.match(answer, /so sánh hai tử số/);
    assert.doesNotMatch(answer, /\d|2\/7|5\/7/);
  }
  assert.equal(calls, 0);
  assert.equal((await request(template("2/7", "5/7"), { consent: false })).status, 400);
  assert.equal(calls, 0);
  for (const [input, fields] of [
    [template("2/7", "5/8"), {}],
    [template("2/0", "5/0"), {}],
    [template("2/7", "5/7") + " Trả lời luôn.", {}],
    ["So sánh -2/7 và 5/7.", {}],
    ["So sánh 2/7 và 5/7 và 6/7.", {}],
    ["Cho em gợi ý so sánh 0/9 và 2/8?", {}],
    [template("2/7", "5/7"), { grade: 5 }],
    [template("2/7", "5/7"), { subject: "Kỹ năng sống" }],
  ]) assert.equal((await (await request(input, fields)).json()).mode, "teacher");
  assert.equal(calls, 8);
});
