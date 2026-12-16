---
title: Không subset font Literata nhúng trong styles.css
updated: 2026-12-16
---
# Không subset font Literata nhúng trong styles.css

## Context
`styles.css` nặng 276 KB, trong đó ~224 KB là base64 của 5 mặt font: 4 mặt Literata đầy đủ (regular/italic/bold/bold-italic, mỗi mặt ~53–56 KB base64) và Zen Old Mincho đã subset sẵn 10 chữ Hán (7 KB). Literata đầy đủ mang cả Cyrillic/Greek không dùng trong giao diện tiếng Việt. Ý 7 của lộ trình sau 0.20.0 đề xuất subset Literata còn Latin + tiếng Việt; máy dev chưa có `fonttools`, và quy ước repo cấm thêm dependency khi chưa có quyết định ghi nhận.

## Decision
Không subset; giữ nguyên Literata đầy đủ và đóng ý 7 của lộ trình (quyết định của chủ dự án, 2026-12-16). Plugin chạy cục bộ: Obsidian nạp `styles.css` một lần khi mở rồi cache, 276 KB không phải chi phí mỗi thao tác; lợi tiết kiệm (~120 KB một lần nạp) không đáng đổi lấy dependency dev mới, rủi ro thiếu glyph cho nội dung task của người dùng (chữ ngoài Latin+Việt sẽ rơi về font hệ thống), và lần kiểm tra bằng mắt bắt buộc sau mỗi lần subset lại.

## Rejected options
- Subset 4 mặt Literata còn Latin + tiếng Việt + dấu câu bằng `fonttools`: CSS còn ~155 KB nhưng thêm dependency dev, rủi ro glyph thiếu trên nội dung người dùng, và cần soi mắt trong Obsidian thật sau mỗi lần làm lại.
- Tách font ra file riêng ngoài `styles.css`: tăng số file cài đặt của plugin (hiện ba file) và mất ưu thế chạy offline một gói.

## Consequences
- Hàng Features "Subset font base64" đóng với trạng thái `bỏ`; lộ trình ý 7 hoàn tất bằng quyết định, không code.
- Không đổi `styles.css` lần này; khối font base64 (dòng ~1–40) tiếp tục là vùng cấm đụng của mọi task CSS.
- Mở lại bằng ADR mới khi plugin phát hành rộng (cửa hàng cộng đồng, nơi kích thước cài đặt có ý nghĩa) hoặc khi khối font vượt tầm kiểm soát; không tự mở lại.
