# HỒ SƠ TỔNG HỢP TRUY SOÁT — HEALTH SI & PORTWAY SI
Ngày tổng hợp: 02/12/2026 (giờ Việt Nam)
Chủ thể khai báo tác giả: Nguyễn Văn Minh
Mục đích: chuẩn bị hồ sơ đăng ký quyền tác giả chương trình máy tính và chứng cứ quá trình sáng tạo/sử dụng AI.

> Phân loại chứng cứ: (A) dữ liệu GitHub/PR/CI có thể mở kiểm tra; (B) lời khai và nội dung hội thoại được tái dựng; (C) tài liệu/bằng chứng gốc còn phải bổ sung. Không đánh đồng A, B và C.

## I. KẾT LUẬN ĐIỀU HÀNH
- Người dùng ngày 02/12/2026 xác nhận mình trực tiếp sáng tạo, thiết kế, quyết định kiến trúc, định hướng chức năng, kiểm tra và chỉnh sửa mã; AI hỗ trợ nghiên cứu, đề xuất, viết mã, rà soát và kiểm thử. Đây là lời khai của tác giả, cần ký trên hồ sơ chính thức.
- GitHub lưu lịch sử phát triển của hai dự án từ ít nhất 24/10/2026 (HEALTH SI) và 20/11/2026 (PORTWAY repo). Lịch sử commit cho thấy nhiều mốc phát triển tính năng và chỉnh sửa.
- Có snapshot refs, PR, commit SHA, CI và tài liệu provenance; tuy nhiên các snapshot refs hiện là nhánh Git, không phải tag bất biến/bảo vệ.
- Bằng chứng hội thoại AI hiện là trích đoạn/tóm lược trong ChatGPT và báo cáo Claude người dùng đã dán; chưa có bản export gốc đầy đủ của cả hai nền tảng.
- Chưa thể nối đầy đủ từng prompt/response AI với từng tệp/dòng code/commit; chưa thể kết luận tỷ lệ đóng góp AI.
- Rà soát giấy phép thư viện/asset chưa hoàn tất; không có cơ sở khẳng định toàn bộ dependency/asset đã cleared.

## II. TUYÊN BỐ VAI TRÒ TÁC GIẢ VÀ AI
### 1. Lời xác nhận của tác giả
Ngày 02/12/2026, người dùng xác nhận “đúng là tôi” đối với tuyên bố:
- Trực tiếp hình thành ý tưởng, xác định mục tiêu và yêu cầu nghiệp vụ.
- Trực tiếp thiết kế, quyết định kiến trúc/định hướng chức năng.
- Trực tiếp xem xét, kiểm tra, yêu cầu sửa đổi và chỉnh sửa mã nguồn.
- AI là công cụ hỗ trợ nghiên cứu, đề xuất, viết/sửa mã, rà soát và kiểm thử.
- Logo do người dùng tự thiết kế với sự hỗ trợ của AI (khai báo đã cung cấp trước đó).

Lưu ý: cần xác nhận riêng chính xác ai thực hiện thao tác thiết kế logo, công cụ nào được dùng, file nguồn và mức độ chỉnh sửa. Không mặc định AI không có đóng góp sáng tạo đối với mọi tài sản đồ họa nếu chưa kiểm tra.

### 2. Vai trò công cụ theo phân công của người dùng
- ChatGPT: phân tích yêu cầu, kiến trúc/đặc tả, hỗ trợ code và tích hợp, kiểm chứng, bảo mật, CI, lập tài liệu.
- Claude: theo phân công giai đoạn hiện tại, rà soát kiến trúc, audit, góp ý, kiểm thử; báo cáo Claude hiện có phần do người dùng chuyển/dán vào ChatGPT.
- Dot: chỉ được nhắc trong giai đoạn điều phối ban đầu; người dùng đã chốt giai đoạn hoàn thiện chỉ sử dụng ChatGPT và Claude. Không đưa Dot vào vai trò hiện hành.
- Không gán cụ thể một dòng mã cho ChatGPT/Claude nếu chưa có prompt/response gốc và liên kết tới commit.

## III. DÒNG THỜI GIAN TÁI DỰNG
Các mốc hội thoại được giữ theo timestamp nguồn; UTC được quy đổi sang giờ Việt Nam khi có thể. Mốc GitHub nêu rõ UTC.

### 24/10/2026 — HEALTH SI bắt đầu có lịch sử mã nguồn
- Git history có các commit đầu: “Initial commit” lúc 06:14:52Z; “Create index.html” lúc 06:18:40Z; tiếp đó cập nhật giao diện/luồng tư vấn AI trong cùng ngày.
- Đây là chứng cứ repository có lịch sử mã nguồn từ 24/10/2026, không phải bằng chứng độc lập ai viết từng dòng.

### 20–22/11/2026 — HEALTH SI hình thành ứng dụng và hệ thống tri thức
- Git history cho thấy các mốc: bản Pi Browser prototype; hướng dẫn triển khai; Worker AI độc lập; kết nối frontend với API có consent; xác minh Pi identity phía server; thiết kế hành vi AI và chính sách bằng chứng; schema D1/knowledge engine; trang quản trị tri thức; nguồn sức khỏe đã rà soát; an toàn tình huống khẩn cấp; giao diện mobile-first.
- Các commit tiêu biểu:
  - `1dc2ba1e7e334d0f98545237f453256c37ef0048` — Build Health SI Pi Browser prototype (21/11/2026 14:54:37Z).
  - `917f002efbbe8f342532df41d0647ee5d7c442df` — Define Health SI AI behavior, evidence policy and knowledge schema.
  - `6c54a753a0b145ca4bf0df8b697ede5e2c146b45` — Add isolated knowledge database schema.
  - `67af8d153b8e9148a3cee7cf7c45c32f0f517bd6` — Add isolated knowledge search and admin ingestion endpoints.
  - `aa8950692b57cffcc64dcc72b99ba2010a05e5e0` — Add server-side Pi identity verification endpoint.
  - `571f63feb4561dfa39658455061467e3919af78e` — Ground Health SI education in two reviewed official sources.
  - `7e3e5906e248385614450856bc345e2a590edc5e` — Prioritize emergency calls and redirect out-of-scope requests.
- Hội thoại 24/11/2026 02:44Z–04:13Z: người dùng yêu cầu phối hợp AI, quy định nhánh riêng/PR/main bảo vệ, owner duyệt merge/production, không chia sẻ dữ liệu giữa hai SI, không đụng secrets. Phân công AI ban đầu có Dot; sau đó được thay bằng mô hình chỉ ChatGPT + Claude.

### 24/11/2026 — HEALTH SI PR #2
- PR #2: https://github.com/Minhnv90/-pi-health-ai/pull/2
- Nhánh: `gpt/buoc1-health`; head SHA hiện ghi trong PR: `ed0fa167b748cdbc8fabe922d3de708d8f12be43`; base `main`; Draft/open, chưa merge tại lần kiểm tra.
- PR body ghi bàn giao ChatGPT → Claude; các commit nêu: `a007f1f`, `9ea56e5`, `14da123`, `9981be5`, `ed0fa167`.
- Phạm vi: giới hạn gửi 6/60 giây, timeout, xử lý JSON object guard, README và kiểm tra kết nối. PR body ghi UI 7 ca và API 4 ca chưa chạy tại thời điểm bàn giao; cần thêm ca JSON null/array.
- Không có staging/deploy production được ghi nhận trong PR body. Cần mở PR diff/commit để xác nhận chi tiết mã.

### 20/11/2026 trở đi — PORTWAY SI
- Repository PORTWAY được tạo 20/11/2026 02:38:33Z (theo metadata repo trong PR response).
- Git history/PR gần đây cho thấy các nhóm phát triển: knowledge/RAG và nguồn dữ liệu logistics; D1 staging; nghiên cứu hành lang Cần Giờ; quyết định Cloudflare Access Email OTP cho doanh nghiệp; workspace onboarding, membership/RBAC, JWT verifier; test cách ly dữ liệu và chống giả mạo identity.
- Các commit tiêu biểu trên nhánh PR #18/#19:
  - `96297abb886127ec0478428f3d6bd3efb12aef6f` — quyết định Access Email OTP làm phương thức đăng nhập doanh nghiệp mặc định.
  - `9533292ec08c2a3d0d3687f04e824d2a2b1b95b6` — thêm seed nghiên cứu dự án/hành lang Cần Giờ.
  - `365b104e9a04ee382c74a51e48ab740fc181efb9` — ghi nhận quyết định Email OTP và hành lang logistics Cần Giờ.
  - `530f3638b388d2eacff749c3a09e10613d29d008` — fail-closed Cloudflare Access JWT verifier.
  - `d208f8b10fa021b602b5ab4bf91b868b1da22277` — workspace membership resolver phía server.
  - `f844468739f3abf9fdd431c83bd7cd7d984f5c42` — Access-authenticated workspace onboarding.
  - `c38d669f9ca86bd64423761cb0791ce72460974a` — bind D1 độc lập và Worker staging PORTWAY.
  - `18e3c9396f3766a5580e5eda9444dbfe3abb90fd` — parse chính xác Content-Type cho workspace.
  - `8a51964a9fc19d8e292182a4b1ea8086a384df4b` — harden baseline regression detector.

### 01/12/2026 — Chốt mô hình làm việc và kiểm soát
- Người dùng chốt chỉ dùng ChatGPT + Claude cho giai đoạn hoàn thiện.
- Quy trình staging-first; yêu cầu SHA, PR, diff và CI log; không tự merge/deploy production, không sửa secrets hoặc xóa dữ liệu khi chưa được owner duyệt.
- HEALTH SI: commit staging từng được báo cáo là `f2e0e60dd3652e3c5d8129eb5402170167f09623`; sau đó sửa cấu hình D1 staging bằng `237a029bff67ecf0b8d0b5a03f4f05b263996f47` và `6f0810c227fd05b15e08a6e9c6b5b8cffacf39f8`.
- PORTWAY: quyết định Cloudflare Access Email OTP là default business auth; Pi Login có thể là bổ sung, theo yêu cầu sản phẩm được ghi nhận trong hội thoại.

### 02/12/2026 — PR bảo mật, snapshot và hồ sơ pháp lý
- PORTWAY PR #18: https://github.com/Minhnv90/PortWay-SI-policy/pull/18 — Draft/open, base `staging/si-handover`, head `8a51964a9fc19d8e292182a4b1ea8086a384df4b`, 7 commits, 3 files, +230/-38. Phạm vi Content-Type nghiêm ngặt và kiểm tra identity spoof. PR ghi rõ chưa staging HTTP/runtime test, chưa migration/deploy.
- PORTWAY PR #19: https://github.com/Minhnv90/PortWay-SI-policy/pull/19 — Draft/open, base `staging/si-handover`, head `fd232b4a931077d7da519ab35b775761fe842a0d`, 7 commits, 4 files, +310/-38. Unit tests JWT RS256: chữ ký hỏng, sai audience/issuer, hết hạn/chưa hiệu lực, alg none/HS256, kid lạ, issuer config sai. PR ghi rõ offline unit tests, không chứng minh Cloudflare Access policy hoặc staging runtime.
- HEALTH PR #19: https://github.com/Minhnv90/-pi-health-ai/pull/19 — Draft/open, base `staging/si-handover`, head `1e68fcfbeaddfd0a74e86c381001035de760cda4`, 5 commits, 3 files, +52/-10. Sửa matching tiếng Việt có dấu/không dấu để tránh va chạm; staging runtime/production chưa thực hiện theo PR body.
- HEALTH PR #2 nêu ở phần trên vẫn là lịch sử sớm; PR #19 là nhánh sửa lỗi mới hơn, không được nhầm là PR thay thế hay cùng một thay đổi.
- Snapshot refs:
  - PORTWAY PR18: `freeze/2026-12-02-portway-pr18` → `8a51964a9fc19d8e292182a4b1ea8086a384df4b`.
  - PORTWAY PR19: `freeze/2026-12-02-portway-pr19` → `fd232b4a931077d7da519ab35b775761fe842a0d`.
  - HEALTH PR19: `freeze/2026-12-02-health-pr19` → `1e68fcfbeaddfd0a74e86c381001035de760cda4`.
  - Đây là branch pointers, chưa phải immutable tags/protected refs.

## IV. THỐNG KÊ LỊCH SỬ GITHUB ĐÃ XUẤT
Tệp: `legal-evidence/github-history-2026-12-02.json` ở mỗi nhánh evidence.
- PORTWAY PR18: 100 commit gần nhất, từ 02/12/2026 03:14:53Z đến 27/11/2026 07:44:17Z.
- PORTWAY PR19: 100 commit gần nhất, từ 02/12/2026 00:35:39Z đến 27/11/2026 07:44:17Z.
- HEALTH PR19: 79 commit, từ 02/12/2026 03:07:40Z đến 24/10/2026 06:14:52Z.
- Tổng cộng 279 record trong các snapshot này; PORTWAY hai nhánh có phần lịch sử chồng lặp đáng kể, vì vậy 279 không phải 279 commit duy nhất.
- PORTWAY export bị giới hạn 100 commit mỗi nhánh, chưa phải full pagination toàn bộ history.
- Metadata author/committer trên GitHub không xác minh ai thực sự gõ code.

## V. LIÊN KẾT HỒ SƠ CHỨNG CỨ ĐÃ TẠO
### PORTWAY SI — nhánh `evidence/legal-ai-2026-12-02-portway`
- Lịch sử GitHub JSON: `legal-evidence/github-history-2026-12-02.json`
- AI provenance: https://github.com/Minhnv90/PortWay-SI-policy/blob/evidence/legal-ai-2026-12-02-portway/legal-evidence/IP-AI-PROVENANCE-2026-12-02.md
- Xác nhận tác giả + lịch sử AI: https://github.com/Minhnv90/PortWay-SI-policy/blob/evidence/legal-ai-2026-12-02-portway/legal-evidence/AUTHOR-DECLARATION-AND-AI-WORK-HISTORY-2026-12-02.md
- Third-party license audit: https://github.com/Minhnv90/PortWay-SI-policy/blob/evidence/legal-ai-2026-12-02-portway/legal-evidence/THIRD-PARTY-LICENSE-AUDIT-2026-12-02.md

### HEALTH SI — nhánh `evidence/legal-ai-2026-12-02-health`
- Lịch sử GitHub JSON: `legal-evidence/github-history-2026-12-02.json`
- AI provenance: https://github.com/Minhnv90/-pi-health-ai/blob/evidence/legal-ai-2026-12-02-health/legal-evidence/IP-AI-PROVENANCE-2026-12-02.md
- Xác nhận tác giả + lịch sử AI: https://github.com/Minhnv90/-pi-health-ai/blob/evidence/legal-ai-2026-12-02-health/legal-evidence/AUTHOR-DECLARATION-AND-AI-WORK-HISTORY-2026-12-02.md
- Third-party license audit: https://github.com/Minhnv90/-pi-health-ai/blob/evidence/legal-ai-2026-12-02-health/legal-evidence/THIRD-PARTY-LICENSE-AUDIT-2026-12-02.md

## VI. KIỂM TRA THƯ VIỆN VÀ TÀI SẢN BÊN THỨ BA
### PORTWAY
- Có `frontend/package.json` và `frontend/pnpm-lock.yaml` (pnpm lockfile v9).
- Nhìn thấy dependency: Next.js 15.5.12, React 19, Vercel AI SDK, Radix UI, lucide-react 0.454.0, Recharts, date-fns, Embla, Geist, React Hook Form, Zod, Tailwind/PostCSS và các gói hỗ trợ.
- Chưa có SBOM/license checker report; chưa rà soát hết ảnh/icon/font/template trong `frontend/public`; Pi SDK CDN cần đối chiếu Developer Agreement/branding.
- Kết luận: BLOCKED — chưa đủ chứng cứ xác nhận quyền cho toàn bộ thư viện và asset.

### HEALTH
- Snapshot được rà soát chưa thấy manifest/lockfile npm tại root và các vị trí `modules/` đã kiểm tra; chưa có SBOM.
- README có Pi SDK CDN; cần rà soát toàn bộ CDN/import, font/icon/ảnh/template, mã copy/derived và các file ZIP/asset.
- Kết luận: BLOCKED — thiếu chứng cứ, không đồng nghĩa đã phát hiện vi phạm.

## VII. DANH MỤC CÒN THIẾU / CẦN THU THẬP
1. Export gốc ChatGPT: các cuộc hội thoại về ý tưởng, yêu cầu, kiến trúc, code, review, sửa lỗi, test; giữ timestamp, nội dung prompt/response và tệp đính kèm.
2. Export gốc Claude: cùng tiêu chí; lưu report, file, timestamp và metadata workspace/tài khoản.
3. Bản bàn giao Claude do người dùng dán lại: lưu nguyên văn thành PDF/HTML hoặc tệp gốc kèm ngày nhận; ghi rõ đây là bản do người dùng cung cấp, không phải chứng cứ xác thực trực tiếp từ Claude.
4. Bảng traceability từng hạng mục: yêu cầu của tác giả → phản hồi AI → quyết định/chỉnh sửa của tác giả → PR → commit SHA → file/line → test/CI.
5. File thiết kế logo gốc, bản nháp, vector/source, prompt AI (nếu có), ngày tạo/chỉnh sửa, nguồn font/icon/ảnh và các giấy phép tương ứng.
6. ZIP phát hành theo từng phiên bản, SHA-256, ngày tạo, nguồn repository, manifest danh sách file và bản chụp giao diện.
7. Danh sách người/cộng tác viên khác có đóng góp, hợp đồng thuê ngoài/đặt hàng/chuyển giao quyền (nếu có).
8. Hoàn tất SBOM SPDX hoặc CycloneDX, LICENSE/NOTICE và attribution cho dependency/asset.
9. Xác định chính xác phiên bản chương trình máy tính sẽ nộp: tên, version, ngày hoàn thành, ngôn ngữ, môi trường, dung lượng, SHA-256 và trích đoạn mã nguồn theo yêu cầu thủ tục.
10. Ký bản tuyên bố tác giả và kiểm tra sự thống nhất giữa tờ khai, mô tả tác phẩm, file mã nguồn, hồ sơ AI và giấy phép bên thứ ba.

## VIII. NGUYÊN TẮC BẢO TOÀN CHỨNG CỨ
- Giữ nguyên lịch sử Git; không rebase/force-push hoặc viết lại commit đã dùng làm snapshot.
- Branch snapshot hiện không bất biến; nên owner tự tạo signed annotated tags và bật ruleset/branch protection trong GitHub nếu muốn khóa lâu dài.
- Lưu bản export GitHub/AI cục bộ, tạo SHA-256, ghi ngày nhận và giữ một bản không chỉnh sửa.
- Không đưa token, secret, thông tin sức khỏe, dữ liệu người dùng hoặc dữ liệu doanh nghiệp nhạy cảm vào hồ sơ công khai.
- Không tuyên bố “AI không có bất kỳ đóng góp sáng tạo nào” nếu chưa kiểm tra nội dung AI tạo; mô tả trung thực AI là công cụ hỗ trợ và chỉ rõ mức độ sử dụng.
- Không tuyên bố “100% tự viết” hay “đã cleared toàn bộ license” khi chưa có chứng cứ.

## IX. TRẠNG THÁI TỔNG
| Hạng mục | Trạng thái |
|---|---|
| Lời xác nhận tác giả | ĐÃ GHI NHẬN, cần ký |
| GitHub history | ĐÃ XUẤT MỘT PHẦN; PORTWAY chưa phân trang đầy đủ |
| Snapshot refs | ĐÃ TẠO; chưa bất biến |
| PR/CI evidence | ĐÃ CÓ; các PR nêu trên đều Draft, chưa merge |
| ChatGPT conversation export | CHƯA CÓ BẢN GỐC ĐẦY ĐỦ |
| Claude conversation export | CHƯA CÓ BẢN GỐC ĐẦY ĐỦ |
| AI-to-commit traceability | CHƯA HOÀN TẤT |
| Logo/design source evidence | CHƯA TẬP HỢP ĐẦY ĐỦ |
| Third-party license/SBOM | BLOCKED |
| Final registration package | CHƯA SẴN SÀNG NỘP |

---
Bản tổng hợp nội bộ này dựa trên metadata GitHub/PR đã truy xuất, hồ sơ evidence đã tạo và các trích đoạn hội thoại còn khả dụng. Người dùng cần rà soát sự chính xác và ký xác nhận trước khi sử dụng chính thức.
