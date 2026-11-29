import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const teacherUrl = new URL("../modules/teacher.mjs", import.meta.url).href;
const source = (await readFile(new URL("../worker.js", import.meta.url), "utf8")).replace("./modules/teacher.mjs", teacherUrl);
const resolved = source.replace(/(["'])(\.\/modules\/[^"']+)\1/g, (_,q,p)=>q+new URL("../"+p.slice(2),import.meta.url).href+q);
const worker=(await import("data:text/javascript;base64,"+Buffer.from(resolved).toString("base64"))).default;
test("approved RAG reaches AI, draft excluded, citations distinguished", async () => {
  let messages;
  const env = {ALLOWED_ORIGINS:"https://example.test", AI_MODEL:"fake", AI:{run:async (_, args)=>{messages=args.messages;return {response:"Thông tin tham khảo [N1]"};}}, KNOWLEDGE_DB:{prepare(sql){assert.match(sql,/approval_status = 'approved'/);return {bind(){return {all:async()=>({results:[{approval_status:"approved",title:"Test",body:"FAKE_APPROVED_MARKER",source_url:"https://example.test/source",evidence_level:"verified_primary",source_title:"Test guideline",source_organization:"Public health authority",published_at:"2026-01-01",updated_at:"2026-02-01",jurisdiction:"VN",reviewer:"reviewer-a"},{approval_status:"draft",body:"FAKE_DRAFT_MARKER",source_url:"https://example.test/draft"}]})};}};}}};
  const res=await worker.fetch(new Request("https://worker.test/api/health-assist",{method:"POST",headers:{Origin:"https://example.test","Content-Type":"application/json"},body:JSON.stringify({consent:true,question:"Thông tin sức khỏe giả lập"})}),env);
  assert.equal(res.status,200);
  assert.match(messages[0].content,/FAKE_APPROVED_MARKER/);
  assert.match(messages[0].content,/classification.*ĐÃ XÁC NHẬN/);
  assert.match(messages[0].content,/Public health authority/);
  assert.doesNotMatch(messages[0].content,/FAKE_DRAFT_MARKER/);
  const data=await res.json();
  assert.equal(data.knowledge_count,1);
  assert.equal(data.knowledge_sources[0].cited,true);
  assert.equal(data.knowledge_sources[0].classification,"ĐÃ XÁC NHẬN");
  assert.equal(data.knowledge_sources[0].published_at,"2026-01-01");
});

test("Vietnamese decomposed search matches approved evidence, not private drafts", async () => {
  // Exercise the actual query under SQLite semantics, with no external binding or data.
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(await readFile(new URL("../migrations/0001_knowledge.sql", import.meta.url), "utf8"));
    const insert = db.prepare("INSERT INTO health_knowledge(id,title,body,approval_status,source_url) VALUES (?,?,?,?,?)");
    insert.run("approved-control", "Sức khỏe minh họa", "SYNTHETIC_APPROVED", "approved", "https://example.test/approved");
    insert.run("review-only", "Sức khỏe minh họa", "SYNTHETIC_UNREVIEWED", "needs_review", "https://example.test/review");
    insert.run("draft-only", "Sức khỏe minh họa", "SYNTHETIC_DRAFT", "draft", "https://example.test/draft");
    insert.run("insecure", "Sức khỏe minh họa", "SYNTHETIC_INSECURE", "approved", "http://example.test/insecure");
    insert.run("empty-body", "Sức khỏe minh họa", "  ", "approved", "https://example.test/empty");
    const env = {
      ALLOWED_ORIGINS: "https://example.test",
      KNOWLEDGE_DB: {
        prepare(sql) {
          return { bind(...args) { return { async all() { return { results: db.prepare(sql).all(...args) }; } }; } };
        },
      },
    };
    const request = (query) => new Request("https://worker.test/api/knowledge/search", {
      method: "POST",
      headers: { Origin: "https://example.test", "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    for (const query of ["sức khỏe", "SỨC KHỎE".normalize("NFD")]) {
      const res = await worker.fetch(request(query), env);
      assert.equal(res.status, 200);
      const payload = await res.json();
      assert.deepEqual(payload.records.map((record) => record.id), ["approved-control"], query);
    }
  } finally {
    db.close();
  }
});
