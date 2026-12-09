import {test} from "node:test";
import assert from "node:assert/strict";
import {knowledgeMcp} from "../modules/knowledge-mcp.mjs";
const env={MCP_READ_TOKEN:"test-only",KNOWLEDGE_DB:{}};
const search=async()=>[
 {title:"Approved",approval_status:"approved",source_url:"https://example.org",body:"Evidence body",evidence_level:"verified_primary",source_title:"Guideline",source_organization:"Public health authority",published_at:"2026-01-01",updated_at:"2026-02-01",jurisdiction:"VN",reviewer:"reviewer-a"},
 {title:"Inference",approval_status:"approved",source_url:"https://example.org/inference",body:"Analytical note",evidence_level:"inference"},
 {title:"Unknown level",approval_status:"approved",source_url:"https://example.org/unknown",body:"No explicit evidence level"},
 {title:"Draft",approval_status:"draft",source_url:"https://example.org",body:"Draft body",evidence_level:"verified_primary"},
 {title:"Empty",approval_status:"approved",source_url:"https://example.org",body:" "},
 {title:"Insecure",approval_status:"approved",source_url:"http://example.org",body:"Unsafe source",evidence_level:"verified_primary"}
];
const call=(method,params={},token="test-only")=>knowledgeMcp(new Request("https://example.org/mcp",{method:"POST",headers:{Authorization:"Bearer "+token},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})}),env,search);
test("reject unauthorized",async()=>assert.equal((await call("tools/list",{},"wrong")).status,401));
test("list only read tool",async()=>assert.deepEqual((await (await call("tools/list")).json()).result.tools.map(x=>x.name),["search_knowledge"]));
test("reject write",async()=>assert.equal((await (await call("tools/call",{name:"write",arguments:{query:"abc"}})).json()).error.code,-32602));
test("exclude drafts",async()=>{const x=await (await call("tools/call",{name:"search_knowledge",arguments:{query:"abc"}})).json();assert.deepEqual(JSON.parse(x.result.content[0].text).records.map(r=>r.title),["Approved","Inference","Unknown level"]);});
test("classify evidence conservatively and expose source metadata",async()=>{const x=await (await call("tools/call",{name:"search_knowledge",arguments:{query:"abc"}})).json();const rows=JSON.parse(x.result.content[0].text).records;assert.equal(rows[0].classification,"ĐÃ XÁC NHẬN");assert.equal(rows[0].source_organization,"Public health authority");assert.equal(rows[0].published_at,"2026-01-01");assert.equal(rows[1].classification,"NHẬN ĐỊNH");assert.equal(rows[2].classification,"CHƯA XÁC NHẬN");});
test("reject empty query",async()=>assert.equal((await (await call("tools/call",{name:"search_knowledge",arguments:{query:" "}})).json()).error.code,-32602));
test("reject foreign origin",async()=>assert.equal((await knowledgeMcp(new Request("https://example.org/mcp",{method:"POST",headers:{Authorization:"Bearer test-only",Origin:"https://foreign.example"},body:"{}"}),{...env,ALLOWED_ORIGINS:"https://allowed.example"},search)).status,403));
test("reject oversized payload",async()=>assert.equal((await knowledgeMcp(new Request("https://example.org/mcp",{method:"POST",headers:{Authorization:"Bearer test-only"},body:"x".repeat(16385)}),env,search)).status,413));
test("exclude approved records with empty body or non-HTTPS source",async()=>{const x=await (await call("tools/call",{name:"search_knowledge",arguments:{query:"abc"}})).json();assert.deepEqual(JSON.parse(x.result.content[0].text).records.map(r=>r.title),["Approved","Inference","Unknown level"]);});
