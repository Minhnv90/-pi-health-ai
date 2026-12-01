#!/usr/bin/env node
// HEALTH SI policy pack validator + review-only D1 SQL generator.
import fs from "node:fs";
const file=process.argv[2];
if(!file){console.error("Usage: node scripts/validate-health-policy-pack.mjs <pack.json> [--sql-out <file>]");process.exit(2);}
let p;try{p=JSON.parse(fs.readFileSync(file,"utf8"));}catch(e){console.error("INVALID JSON:",e.message);process.exit(1);}
const errors=[];
if(p.pack_id!=="health_vietnam_policy_watch_2026-12-01_v1")errors.push("Unexpected pack_id");
if(p.rag_enabled!==false)errors.push("rag_enabled must be false");
if(p.approval_status!=="needs_review")errors.push("approval_status must be needs_review");
if(!Array.isArray(p.records)||p.records.length!==4)errors.push("Expected exactly 4 HEALTH SI records");
const ids=new Set();
for(const r of p.records||[]){
 if(!r.id||ids.has(r.id))errors.push("Missing/duplicate id: "+r.id);ids.add(r.id);
 for(const k of ["title","topic","summary","body","source_title","source_organization","source_url","jurisdiction","evidence_level","approval_status","tags"])if(typeof r[k]!=="string"||!r[k])errors.push((r.id||"?")+": missing "+k);
 if(!/^https:\/\//.test(r.source_url||""))errors.push((r.id||"?")+": source URL must be HTTPS");
 if(r.approval_status!=="needs_review")errors.push((r.id||"?")+": approval must remain needs_review");
 if(!/không phải quyền truy cập|không diễn giải/i.test(r.body||"") && r.id==="vn-decree-386-2026")errors.push("Decree 386 health-data guardrail missing");
}
if(errors.length){console.error("VALIDATION FAILED\n- "+errors.join("\n- "));process.exit(1);}
const q=s=>String(s??"").replaceAll("'","''");
const rows=p.records.map(r=>"("+[r.id,r.title,r.topic,r.summary,r.body,r.source_title,r.source_organization,r.source_url,r.published_at||"",r.updated_at||"",r.jurisdiction,r.evidence_level,"needs_review","",r.review_due_at||"",r.tags].map(q).map(v=>"'"+v+"'").join(",")+")");
const sql="-- HEALTH SI review-only import. Staging only.\nBEGIN IMMEDIATE;\nINSERT INTO health_knowledge (id,title,topic,summary,body,source_title,source_organization,source_url,published_at,updated_at,jurisdiction,evidence_level,approval_status,reviewer,review_due_at,tags) VALUES\n"+rows.join(",\n")+"\nON CONFLICT(id) DO UPDATE SET title=excluded.title,topic=excluded.topic,summary=excluded.summary,body=excluded.body,source_title=excluded.source_title,source_organization=excluded.source_organization,source_url=excluded.source_url,published_at=excluded.published_at,updated_at=excluded.updated_at,jurisdiction=excluded.jurisdiction,evidence_level=excluded.evidence_level,approval_status='needs_review',reviewer='',review_due_at=excluded.review_due_at,tags=excluded.tags;\nCOMMIT;\n";
const n=process.argv.indexOf("--sql-out");if(n>=0&&process.argv[n+1])fs.writeFileSync(process.argv[n+1],sql);else console.log(sql);
console.log("PASS: HEALTH schema fields; "+rows.length+" records; RAG disabled; all records needs_review.");
