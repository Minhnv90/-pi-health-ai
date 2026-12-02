# Rà soát thư viện và tài sản bên thứ ba — HEALTH SI — 02/12/2026

## Snapshot
- Repo: https://github.com/Minhnv90/-pi-health-ai
- Mã nguồn đóng băng tham chiếu: `freeze/2026-12-02-health-pr19` → `1e68fcfbeaddfd0a74e86c381001035de760cda4`
- Kiểm tra root và `modules/`: không thấy package.json, package-lock.json, pnpm-lock.yaml hoặc yarn.lock trong các vị trí đã kiểm tra.
- Repo có tải Pi SDK từ `https://sdk.minepi.com/pi-sdk.js` theo README.
- Chưa tìm thấy LICENSE hoặc NOTICE ở root trong snapshot đã kiểm tra.

## Đánh giá sơ bộ
- Không có manifest/lockfile nên chưa thể xác định một danh mục dependency npm hoàn chỉnh hoặc phiên bản dependency đã được khóa.
- Cần rà soát toàn bộ source HTML/JS/CSS, thư viện tải từ CDN, font, icon, ảnh, template, mã copy/derived và file zip/asset nếu có.
- Pi SDK cần đối chiếu Developer Agreement/terms và điều kiện branding.
- Không có SBOM, license inventory hay license notices đã được xác minh.

## Kết luận
`BLOCKED` — chưa thể xác nhận quyền sử dụng đầy đủ đối với tất cả thành phần bên thứ ba. Điều này không đồng nghĩa đã phát hiện vi phạm; hiện tại là thiếu chứng cứ để kết luận.

## Việc cần hoàn tất
1. Trích xuất danh sách mọi URL/CDN/import và asset trong snapshot.
2. Xác minh phiên bản, nguồn tải, license text/NOTICE và điều kiện thương mại cho từng thành phần.
3. Tạo SBOM SPDX/CycloneDX và bảng asset.
4. Bổ sung LICENSE của dự án sau khi chủ dự án chốt license; không tự áp đặt.
