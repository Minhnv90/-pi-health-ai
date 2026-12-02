# BIÊN BẢN BỔ SUNG — XÁC NHẬN TÁC GIẢ VÀ LỊCH SỬ AI HỖ TRỢ
Ngày lập: 02/12/2026
Phạm vi: HEALTH SI và PORTWAY SI
Chủ thể xác nhận: Nguyễn Văn Minh (theo thông tin người dùng cung cấp trong cuộc hội thoại)

## 1. Xác nhận của người dùng
Ngày 02/12/2026, người dùng xác nhận rõ: “đúng là tôi” đối với nội dung tuyên bố rằng mình là người trực tiếp sáng tạo hai phần mềm; trực tiếp thiết kế, quyết định kiến trúc, định hướng chức năng, kiểm tra và chỉnh sửa mã nguồn. AI hỗ trợ nghiên cứu, đề xuất, viết mã, rà soát và kiểm thử.

Nội dung trên được ghi nhận là lời xác nhận của người dùng/chủ thể tự nhận là tác giả. Đây không phải kết luận pháp lý độc lập về quyền tác giả, không thay thế chữ ký trên tờ khai chính thức, hợp đồng, chứng cứ gốc hoặc đánh giá của cơ quan có thẩm quyền.

## 2. Lịch sử phối hợp AI được tái dựng từ hội thoại ChatGPT hiện có
Lưu ý: đây là bản tóm lược từ những đoạn hội thoại và báo cáo được lưu/đưa vào ChatGPT; chưa phải bản xuất toàn bộ lịch sử tài khoản ChatGPT hoặc Claude. Mốc thời gian dưới đây là UTC nếu nguồn hội thoại hiển thị UTC.

### 24/11/2026 — Khởi tạo quy trình phối hợp
- Người dùng yêu cầu phối hợp AI để phát triển HEALTH SI và PORTWAY SI; người dùng giữ quyền phê duyệt cuối, quản lý API token và quyền production.
- Vai trò được thảo luận ban đầu: ChatGPT phụ trách kiến trúc, kiểm chứng, bảo mật và chất lượng; Claude phụ trách lập trình, tích hợp, sửa lỗi, kiểm thử; Dot từng được nhắc trong giai đoạn điều phối/nghiên cứu ban đầu.
- Người dùng đặt giới hạn: đọc PR đang mở trước khi sửa, chỉ thay đổi đúng phạm vi, không tự ý staging/merge/deploy; yêu cầu bàn giao trực tiếp PR, diff và danh sách kiểm thử, nêu rõ phần chưa chạy.

### 24/11/2026 — HEALTH SI, vòng sửa lỗi đầu
- Bản ghi hội thoại cho thấy ChatGPT đã hỗ trợ tạo các thay đổi A–D trên nhánh `gpt/buoc1-health` và mở PR #2 ở trạng thái Draft.
- Phạm vi được ghi nhận gồm giới hạn tần suất 6 yêu cầu/60 giây, xử lý payload/lỗi/timeout và nút ping.
- Tại thời điểm báo cáo, thay đổi chưa được staging, merge hoặc deploy. Cần đối chiếu trực tiếp PR, commit và diff để xác lập chính xác từng tệp/mã.

### 01/12/2026 — Chốt lại mô hình phối hợp và kiểm soát
- Người dùng cập nhật chỉ sử dụng ChatGPT và Claude cho giai đoạn hoàn thiện; ChatGPT tập trung triển khai code/tích hợp/CI, Claude tập trung kiến trúc và kiểm toán.
- Người dùng yêu cầu staging-first; không merge, deploy, thay secrets hoặc xóa dữ liệu nếu chưa có phê duyệt; chỉ đánh dấu PASS khi có bằng chứng; yêu cầu SHA, PR và log.
- Định hướng sản phẩm được xác định: HEALTH SI phục vụ sức khỏe, gia đình và giáo dục; PORTWAY SI tập trung logistics, cảng, RFQ/đối tác và nghiên cứu hỗ trợ hoạt động doanh nghiệp.

### 02/12/2026 — Đóng băng snapshot và lập hồ sơ chứng cứ
- Các nhánh snapshot được tạo để trỏ tới các SHA đã xác định:
  - PORTWAY PR #18: `8a51964a9fc19d8e292182a4b1ea8086a384df4b`
  - PORTWAY PR #19: `fd232b4a931077d7da519ab35b775761fe842a0d`
  - HEALTH PR #19: `1e68fcfbeaddfd0a74e86c381001035de760cda4`
- Lịch sử commit GitHub đã được xuất thành JSON ở các nhánh hồ sơ chứng cứ. Bản xuất PORTWAY mỗi nhánh lấy tối đa 100 commit; HEALTH lấy 79 commit. Không nên mô tả đây là toàn bộ lịch sử trọn đời nếu chưa phân trang hết.
- Đã tạo tài liệu AI provenance và kiểm tra sơ bộ thư viện bên thứ ba. Kiểm tra giấy phép vẫn ở trạng thái BLOCKED do chưa có SBOM/license inventory đầy đủ.

## 3. Vai trò và ranh giới đóng góp
### Người dùng — tác giả/chủ thể quyết định theo lời xác nhận
- Đưa ra ý tưởng, mục tiêu và yêu cầu nghiệp vụ.
- Quyết định phạm vi, kiến trúc/định hướng sản phẩm và các ưu tiên.
- Xem xét, phê duyệt, yêu cầu sửa đổi và trực tiếp chỉnh sửa mã theo lời xác nhận.
- Kiểm soát quyền truy cập, token, staging và quyết định phát hành.

### ChatGPT — công cụ AI hỗ trợ
- Hỗ trợ phân tích yêu cầu, kiến trúc, đề xuất giải pháp và tiêu chí chấp nhận.
- Hỗ trợ viết/sửa mã, tích hợp, kiểm tra CI, rà soát bảo mật và lập tài liệu.
- Các nội dung cụ thể phải được liên kết với prompt/response, PR, commit SHA, diff và log tương ứng trước khi coi là chứng cứ cho một phần đóng góp cụ thể.

### Claude — công cụ AI hỗ trợ
- Theo phân công của người dùng, hỗ trợ rà soát kiến trúc, kiểm toán, góp ý và kiểm thử.
- Những báo cáo Claude được người dùng sao chép vào ChatGPT chỉ là tài liệu do người dùng cung cấp lại; hiện chưa có bản export trực tiếp được xác thực từ tài khoản Claude.
- Không gán một commit hoặc đoạn mã cụ thể cho Claude nếu chưa có prompt/response gốc hoặc bằng chứng bàn giao nối được với commit đó.

### Dot
- Chỉ xuất hiện trong phân công phối hợp ban đầu ngày 24/11/2026; người dùng sau đó đã chốt quy trình hiện tại chỉ gồm ChatGPT và Claude. Không đưa Dot vào vai trò cộng tác hiện hành.

## 4. Chứng cứ hiện có và giới hạn
1. Lời xác nhận tác giả của người dùng trong hội thoại ngày 02/12/2026.
2. Lịch sử commit, SHA, thông điệp commit và metadata GitHub được xuất JSON.
3. Nhánh snapshot, PR, CI workflow và các log GitHub có thể kiểm tra công khai/qua quyền truy cập repo.
4. Hội thoại ChatGPT hiện có và các báo cáo Claude do người dùng dán lại.
5. Tài liệu AI provenance và báo cáo kiểm tra license trong thư mục legal-evidence.

Git metadata chứng minh lịch sử phiên bản và hoạt động trên repository, nhưng tự nó không chứng minh ai thực sự gõ từng dòng code. CI chứng minh các bước kiểm thử đã chạy, không tự chứng minh quyền sở hữu trí tuệ. Hội thoại AI cần được xuất bản gốc, có timestamp và liên kết với commit/file để củng cố chuỗi chứng cứ.

## 5. Những phần cần bổ sung để hoàn thiện hồ sơ
- Xuất toàn bộ hội thoại ChatGPT liên quan đến hai phần mềm, giữ nguyên ngày giờ, tệp đính kèm và nội dung prompt/response.
- Xuất lịch sử Claude từ tài khoản/không gian làm việc của người dùng; giữ nguyên ngày giờ, prompt, câu trả lời, tệp và báo cáo.
- Lập bảng truy vết: yêu cầu của tác giả → AI đề xuất → quyết định/phần chỉnh sửa của tác giả → PR/commit SHA → tệp/dòng mã → kết quả test.
- Lưu bản thiết kế, sơ đồ kiến trúc, wireframe, logo gốc, file nguồn thiết kế và các phiên bản trung gian.
- Hoàn tất SBOM và rà soát license/NOTICE/attribution cho dependency, SDK, font, icon, ảnh, template, mã nguồn và tài sản bên ngoài.
- Ký, ghi ngày trên bản tuyên bố tác giả và kiểm tra tính nhất quán với hồ sơ đăng ký quyền tác giả.

## 6. Kết luận trạng thái
- Ghi nhận lời xác nhận tác giả: ĐÃ GHI NHẬN.
- Lịch sử GitHub và snapshot: ĐÃ TẠO/ĐÃ XUẤT theo phạm vi nêu trên.
- Lịch sử AI: ĐÃ TÁI DỰNG MỘT PHẦN; CHƯA CÓ BẢN EXPORT GỐC ĐẦY ĐỦ.
- Chuỗi truy vết AI → quyết định của tác giả → commit: CHƯA HOÀN TẤT.
- Kiểm tra quyền thư viện bên thứ ba: BLOCKED, cần SBOM và đối chiếu license thực tế.

---
Tài liệu này là bản ghi nhận nội bộ để chuẩn bị hồ sơ. Cần người dùng rà soát, sửa các chi tiết không chính xác và ký xác nhận trước khi nộp cho cơ quan có thẩm quyền.
