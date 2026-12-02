# Hồ sơ nguồn gốc sáng tạo và sử dụng AI — 02/12/2026

## Mục đích và phạm vi
Tài liệu này ghi nhận hiện trạng chứng cứ có thể truy xuất trong GitHub và các thông tin chủ dự án đã khai báo trong trao đổi với ChatGPT. Đây là hồ sơ làm việc phục vụ chuẩn bị đăng ký quyền tác giả, không phải kết luận pháp lý hoặc chứng nhận độc lập về tác giả.

## Khai báo của chủ dự án (cần chủ dự án ký xác nhận)
- Chủ dự án khai báo: trực tiếp hình thành ý tưởng, xác định mục tiêu/chức năng, thiết kế và quyết định kiến trúc, lựa chọn/duyệt giải pháp, kiểm thử và chỉnh sửa mã nguồn.
- Chủ dự án khai báo: AI hỗ trợ đề xuất, soạn thảo và sửa mã; chủ dự án xem xét và quyết định việc chấp nhận thay đổi.
- Chủ dự án khai báo: logo do chủ dự án tự thiết kế với sự hỗ trợ của AI.
- Chủ dự án cần xác nhận lại phạm vi đóng góp cụ thể của từng công cụ AI, từng phần mã/tài liệu/đồ họa; không được khai rằng AI là tác giả hoặc đồng tác giả theo suy đoán.

## Chứng cứ hiện có
1. Git commit history được xuất từ GitHub API vào `github-history-2026-12-02.json`. Tệp giữ SHA, thông điệp commit, thời gian, author/committer metadata của từng commit trong phạm vi API trả về.
2. Pull request và CI:
   - PORTWAY PR #18: https://github.com/Minhnv90/PortWay-SI-policy/pull/18
   - PORTWAY PR #19: https://github.com/Minhnv90/PortWay-SI-policy/pull/19
   - HEALTH PR #19: https://github.com/Minhnv90/-pi-health-ai/pull/19
3. PORTWAY PR #18 baseline regression CI: https://github.com/Minhnv90/PortWay-SI-policy/actions/runs/46801154893 — commit `8a51964a9fc19d8e292182a4b1ea8086a384df4b`; job thành công với baseline detector và mutation detector.
4. HEALTH PR #19 CI: https://github.com/Minhnv90/-pi-health-ai/actions/runs/46800248047 — kiểm thử matching tiếng Việt ở phạm vi unit/regression.
5. Tài liệu thiết kế/giới hạn AI trong repo: `AI_BRAIN.md`, `README.md`, `KNOWLEDGE_ENGINE.md`, `KNOWLEDGE_SYSTEM.md`, `SI-HANDOVER.md` (nếu có ở snapshot tương ứng).
6. Bàn giao kiểm toán Claude do chủ dự án chuyển vào cuộc trò chuyện: mô tả PW-AUD-07 đến PW-AUD-10 và trạng thái xác nhận. Đây là bản chép do chủ dự án cung cấp, không phải log hệ thống xác thực danh tính Claude.

## Giới hạn chứng minh
- GitHub commit author hiện hiển thị tài khoản chủ dự án; metadata này chứng minh lịch sử commit trên GitHub, không chứng minh ai thực sự viết từng dòng mã.
- Không có trong repo một chuỗi prompt/response đầy đủ, timestamp và export gốc từ ChatGPT/Claude gắn trực tiếp với từng commit. Vì vậy chưa thể kết luận tỷ lệ đóng góp AI hay gắn chắc từng đoạn code với một phiên AI.
- CI chứng minh kết quả chạy test, không chứng minh quyền sở hữu trí tuệ.
- Tệp AI_BRAIN là đặc tả hành vi/sản phẩm, không tự nó chứng minh tác giả.

## Cần bổ sung để lập hồ sơ đăng ký
- Xuất bản gốc các cuộc hội thoại ChatGPT/Claude liên quan đến thiết kế, yêu cầu, code review và sửa lỗi; giữ ngày giờ, tên công cụ, nội dung prompt/response và file đính kèm.
- Bảng đối chiếu: yêu cầu của chủ dự án → đề xuất AI → quyết định/chỉnh sửa của chủ dự án → commit SHA/file/line → test/CI.
- Bản phác thảo, file thiết kế logo, lịch sử chỉnh sửa và khai báo quyền đối với các thành phần hình ảnh.
- Xác nhận các cá nhân khác có đóng góp (nếu có), tình trạng thuê ngoài/đặt hàng, hợp đồng chuyển giao quyền (nếu có).
- Bản chụp GitHub PR, CI logs, repo tree, SHA-256 gói mã nguồn nộp đăng ký.

## Nguyên tắc
Không xóa hoặc viết lại lịch sử Git; mọi sửa đổi sau ngày khóa phải đi trên nhánh mới và được ghi nhận riêng. Không đưa secret, token, dữ liệu sức khỏe cá nhân hoặc dữ liệu khách hàng vào hồ sơ công khai.
