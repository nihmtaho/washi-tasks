---
title: Giữ làn "Đang làm" trên bảng
updated: 2026-12-16
---
# Giữ làn "Đang làm" trên bảng

## Context
Bảng có các làn: Làm ngay, Hôm nay, và backlog gồm Đang làm, Chờ làm, Bị chặn, cùng Đã xong. Từ spec ADHD-simplify treo một nghi vấn (mục Next của PROJECT.md): làn "Đang làm" có trùng nhu cầu với "Làm ngay" — dự án một người, ADHD, ưu tiên làm một việc mỗi lúc — hay có chỗ đứng riêng. Bỏ làn đòi hỏi migration trạng thái và phải giữ roundtrip markdown nguyên vẹn theo CONSTRAINTS.

## Decision
Giữ nguyên làn "Đang làm" (quyết định của chủ dự án, 2026-12-16). Việc dở dang — đã bắt đầu, đang treo, cần chỗ nhìn thấy để quay lại — trả lời câu hỏi khác với "Làm ngay" — việc chọn để làm ngay bây giờ. Chi phí nhận thức của một làn quen thuộc nhỏ hơn chi phí migration và rủi ro đụng dữ liệu cũ.

## Rejected options
- Bỏ làn, migrate việc dở dang sang "Chờ làm": gọn UI hơn nhưng mất chỗ quy chiếu việc đang treo; migration trạng thái đụng đọc/ghi `task-manager.md` và đi ngược quy ước không đốt dữ liệu cũ.
- Gộp "Đang làm" vào "Làm ngay": hai ngữ nghĩa chồng lên một làn, buộc người dùng tự phân biệt bằng mắt mỗi lần mở bảng.

## Consequences
- Không code, không migration; nghi vấn từ spec ADHD-simplify đóng bằng quyết định này.
- Hàng Features "Quyết định làn Đang làm" và ý 4 của lộ trình sau 0.20.0 hoàn tất.
- Nếu sau nhiều tuần làn này luôn trống (không việc dở dang nào), quyết định mở lại bằng ADR mới kèm số liệu; không tự mở lại.
