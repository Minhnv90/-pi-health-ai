# HEALTH SI — Bộ công cụ AI chọn lọc cho sức khỏe, giáo dục và gia đình
Ngày biên soạn: 2026-12-01
Nguồn đầu vào: danh sách 50 công cụ do người dùng cung cấp.
Trạng thái: DRAFT / needs_review. Không phải đánh giá độc lập về chất lượng, giá, bảo mật hay khả năng tích hợp.
RAG: DISABLED. Không dùng để chẩn đoán, kê đơn, xử lý hồ sơ sức khỏe cá nhân hoặc thay thế chuyên gia.

## 1. Nhóm ưu tiên cho HEALTH SI

| Công cụ | Nhóm | Ứng dụng phù hợp | Kiểm soát trước khi dùng |
|---|---|---|---|
| ChatGPT | Trợ lý học tập | Giải thích khái niệm, tạo câu hỏi, gia sư STEM | Kiểm chứng kiến thức; không nhập dữ liệu định danh/sức khỏe nhạy cảm |
| Claude | Đọc và viết | Soạn bài, phản biện, giải thích tài liệu dài | Kiểm tra nguồn và độ chính xác |
| Gemini | Hỗ trợ nội dung | Biên tập, diễn đạt, hỗ trợ học tập | Đối chiếu tài liệu gốc |
| Perplexity | Nghiên cứu web | Tìm nguồn, lập danh mục tài liệu | Mở nguồn gốc; phân biệt nguồn chính thức và bài tổng hợp |
| NotebookLM | Hỏi đáp trên tài liệu | Tóm tắt bộ tài liệu do giáo viên/nhà trường cung cấp | Chỉ nạp tài liệu được phép; trích dẫn phải kiểm tra |
| SciSpace | Đọc nghiên cứu | Hỗ trợ hiểu cấu trúc và thuật ngữ bài báo | Không coi phần tóm tắt AI là kết luận khoa học |
| Elicit | Tổng quan nghiên cứu | Tìm và sàng lọc bài báo khoa học | Kiểm tra phương pháp, cỡ mẫu, chất lượng nghiên cứu |
| DeepL | Dịch thuật | Dịch tài liệu học tập | Rà soát thuật ngữ y tế/giáo dục bởi người có chuyên môn |
| Wispr Flow | Nhập liệu giọng nói | Ghi ý tưởng, soạn nháp bằng giọng nói | Kiểm tra quyền microphone, lưu trữ và xóa dữ liệu |
| Otter.ai | Chuyển lời nói thành văn bản | Ghi biên bản lớp/họp khi có đồng ý | Xin phép người tham gia; tránh ghi âm trẻ em hoặc tư vấn sức khỏe nhạy cảm |
| Fireflies.ai | Ghi chú cuộc họp | Tóm tắt họp chuyên môn/nhóm dự án | Xác nhận đồng ý, chính sách lưu trữ và quyền truy cập |
| Canva | Thiết kế học liệu | Infographic, phiếu học tập, slide | Kiểm tra bản quyền hình ảnh và nội dung |
| Gamma | Trình bày | Tạo bản nháp bài giảng/thuyết trình | Kiểm tra dữ kiện, trích dẫn và khả năng truy cập |
| YouLearn | Học qua video | Hỗ trợ tóm tắt nội dung video | Đối chiếu video gốc; chưa xác minh tính năng hiện hành |
| ElevenLabs | Âm thanh/giọng nói | Tạo lời đọc học liệu khi được phép | Chỉ nhân bản giọng nói có sự đồng ý rõ ràng |

## 2. Nhóm dùng có điều kiện
- Suno, Udio: chỉ cân nhắc tạo nhạc nền/học liệu khi quyền sử dụng và điều khoản thương mại rõ ràng.
- HeyGen, Synthesia: video người thuyết trình ảo; phải ghi rõ nội dung tổng hợp, không giả mạo giáo viên/bác sĩ.
- CapCut, Podcastle: hậu kỳ video/âm thanh; rà soát quyền riêng tư của người xuất hiện và dữ liệu tải lên.
- Poe: truy cập nhiều mô hình; phải xác định mô hình thực tế, chính sách dữ liệu và nguồn trả lời.

## 3. Không đưa vào luồng xử lý sức khỏe nhạy cảm
Không tải hồ sơ bệnh án, kết quả xét nghiệm có định danh, thông tin trẻ em, ảnh cá nhân hoặc dữ liệu sức khỏe nhạy cảm lên công cụ bên thứ ba nếu chưa có đánh giá pháp lý, bảo mật, căn cứ xử lý và sự đồng ý phù hợp. Không dùng AI để chẩn đoán, kê đơn, phân loại nguy cơ lâm sàng hoặc thay thế bác sĩ.

## 4. Quy trình kiểm duyệt tri thức
1. Ghi nhận mục đích sử dụng và nhóm người dùng.
2. Kiểm tra website/điều khoản/chính sách quyền riêng tư chính thức của nhà cung cấp.
3. Kiểm tra độ tuổi, khu vực hỗ trợ, giá, giới hạn miễn phí, lưu trữ và xóa dữ liệu.
4. Thử với dữ liệu giả lập, không dùng dữ liệu thật.
5. Ghi người duyệt, ngày rà soát và bằng chứng.
6. Chỉ chuyển approval_status sang approved sau khi có người chịu trách nhiệm duyệt; trước đó giữ needs_review và không bật RAG.

## 5. Trường dữ liệu cần bổ sung trước khi nhập D1
tool_id, name, vendor, official_url, use_case, input_types, output_types, pricing_checked_at, privacy_checked_at, age_limit, data_retention, consent_requirements, limitations, evidence_urls, reviewer, approval_status.

## 6. Giới hạn nguồn
Các mô tả trong tài liệu này là phân loại sơ bộ dựa trên danh sách người dùng gửi, không phải xác minh tính năng/giá hiện tại. Website, điều khoản, bảo mật, giá và khả năng dùng tại Việt Nam của từng sản phẩm CHƯA XÁC NHẬN.
