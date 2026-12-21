# Washi Tasks

Dashboard task cho vault Obsidian. Dữ liệu nằm trong `tasks/task-manager.md` và các file `tasks/items/TASK-xxx.md`.

## Cấu trúc code

| File | Nội dung |
|---|---|
| `src/00-header.js` | hằng số, cài đặt mặc định |
| `src/10-util.js` | ngày tháng, đường dẫn, việc lặp lại, `wtMixin` |
| `src/20-markdown.js` | đọc / ghi task-manager.md, các bước, callout, Chi tiết / Liên kết dạng danh sách |
| `src/30-archive.js` | sửa link khi chuyển file vào lưu trữ |
| `src/35-journal.js` | hoàn tác, lịch sử nhiều bước, redo |
| `src/36-backup.js` | sao lưu tự động, hộp khôi phục, trình duyệt sao lưu + diff |
| `src/37-history.js` | hộp lịch sử hoàn tác |
| `src/38-starter.js` | file mẫu cho vault mới (task-manager.md, mẫu task) |
| `src/40-suggest.js` | gợi ý link, @tên, `ListSuggest` |
| `src/45-daily.js` | trạng thái, nhật ký ngày, done-log, loại task, domain, tag |
| `src/50-board.js` | bảng chính |
| `src/51-board-util.js` | helper giữ focus/cuộn, chữ ký info của bảng |
| `src/52-day.js` | bước nhỏ nhất, mở hộp kết thúc ngày |
| `src/60-ui.js` | nút icon, kéo thả các bước, tooltip |
| `src/61-drag.js` | kéo thả thẻ bằng pointer events: tay nắm, ghost + placeholder dạng bản xem trước đầy đủ của thẻ, FLIP, hit-test, hạ cánh, hủy kéo |
| `src/70-modal.js` | hộp chi tiết task (khung chính) |
| `src/71-modal-side.js` | panel phải: Liên kết + Nhật ký |
| `src/72-modal-fields.js` | callout, Chi tiết / Liên kết dạng danh sách |
| `src/73-modal-pickers.js` | tag, loại, domain |
| `src/74-zoom.js` | hộp sửa lớn giữa màn hình |
| `src/75-newtask.js` | hộp thoại thêm task mới |
| `src/76-eod.js` | kết thúc ngày (không đếm ngược) |
| `src/77-drift.js` | hộp xử lý lệch trạng thái bảng/file |
| `src/78-search.js` | tìm kiếm toàn cục |
| `src/79-due.js` | danh sách task trễ hạn và hạn hôm nay |
| `src/80-plugin.js` | cài đặt, lệnh, plugin |

`main.js` được ghép từ `src/`. Đừng sửa thẳng `main.js`.

## Build và test

```
python build.py          # tạo main.js
python build.py --test   # tạo thêm tests/.bundle.js
node tests/.bundle.js    # chạy test với Obsidian giả lập và dữ liệu mẫu trong tests/fixtures/
python build.py --install "<vault>/.obsidian/plugins/washi-tasks"
```

Có thể đặt biến môi trường `WASHI_PLUGIN_DIR` để chỉ cần gõ `python build.py --install`.

Quy ước: mọi thuộc tính và hàm tự đặt trong lớp kế thừa từ Obsidian (`ItemView`, `Modal`) bắt đầu bằng `wt`, để không trùng tên với Obsidian.

## Lọc nhanh trong Backlog

Thanh lọc đầu mục Backlog gồm ô tìm theo tên/mã task và 3 select **tag**, **loại**, **domain**, kèm nút **Xoá lọc** và dòng tổng kết. Bộ lọc áp cho toàn bảng (Làm ngay, Hôm nay và 3 làn Backlog) theo kiểu AND, không phân biệt dấu/hoa thường; tag/type/domain lấy từ metadata các task đang hoạt động. Khi có từ khoá text, các mục Inbox có chữ tiêu đề (`.wt-title`) không khớp cũng bị ẩn, không tính chữ trên nút `thành task`/`xoá`; lọc tag/type/domain không ảnh hưởng Inbox, còn mục Đã xong giữ nguyên. Dòng tổng kết báo `Đang lọc: x/y việc` hoặc `Không có việc nào khớp bộ lọc.`; số đếm tiêu đề/làn cập nhật theo kết quả. Esc xoá từ khoá, `Xoá lọc` đặt lại cả 4 điều khiển; state còn khi bảng vẽ lại trong phiên và không ghi vào file hay cài đặt.

Khi không lọc, mỗi làn Backlog chỉ hiện tối đa 12 thẻ đầu để bảng gọn; làn dài có nút **Hiện thêm N việc** và đổi thành **Thu gọn** khi mở (số đếm làn hiện `12/tổng` khi thu gọn). Khi đang lọc, giới hạn 12 được bỏ để thấy mọi thẻ khớp kể cả thẻ sâu trong làn; xoá lọc trở về thu gọn trừ làn bạn đã mở. `j`/`k` và kéo thả bỏ qua thẻ đang bị ẩn. Các danh sách task dài ở 3 làn Backlog, Inbox và Đã xong có chiều cao tối đa và tự cuộn bên trong; nút **Hiện thêm**/**Thu gọn** vẫn nằm ngoài vùng cuộn của làn.

## Kéo thả thẻ

- **Chuột/bút**: kéo từ thân thẻ (trừ nút, liên kết, `.wt-title`, `.wt-id`, ô nhập inline và các control khác) sau ngưỡng 6px. Ghost `.wt-drag-ghost` nổi theo con trỏ và là bản xem trước đầy đủ của thẻ (tay nắm, mã, tiêu đề, chip, `⋯`) trong khung thẻ bo góc viền đồng; làn đích sáng `.is-over` bo góc nhẹ. Với *Hôm nay* và 3 làn backlog, placeholder `.wt-drop-placeholder` là bản xem trước mờ (~38%) của chính thẻ đang kéo tại đúng vị trí sắp thả, cao bằng thẻ gốc, thay cho ô chữ "thả vào đây". Khi placeholder đổi chỗ, các thẻ lân cận trượt mượt bằng FLIP; thẻ vừa thả có phản hồi hạ cánh nhẹ. *Làm ngay* và *Đã xong* chỉ outline.
- **Cảm ứng**: chỉ bắt đầu kéo từ tay nắm `.wt-drag-handle` trên thẻ để không cướp cuộn trang; kéo đổi làn được ở mọi bề rộng, kể cả 390px. Nút *Chuyển làn* vẫn giữ làm phương án dự phòng.
- **Ngữ nghĩa thả**: giữ nguyên `wtMove` — thả vào *Làm ngay* đẩy việc cũ xuống *Hôm nay* nếu còn chỗ, *Hôm nay* tối đa 3 việc, 3 làn backlog xếp theo vị trí placeholder (chỉ số thả được quy đổi theo mảng model nên thẻ đang ẩn không làm lệch thứ tự), thả vào *Đã xong* đi qua `wtComplete` (lưu trữ nếu bật), đồng bộ status và hoàn tác được bằng Journal.
- **Hủy và chặn click**: `pointercancel`, `Escape`, `lostpointercapture` hoặc mất focus cửa sổ hủy kéo, không đổi dữ liệu và dọn sạch ghost/placeholder/`.is-over`/`.is-dragging`. Click kế tiếp ngay sau một lần kéo thật bị chặn một lần; click các control thường vẫn chạy. `prefers-reduced-motion` tắt transition/xoay/animation của ghost/placeholder, FLIP và phản hồi hạ cánh nhưng vẫn thả đúng vị trí.
- Kéo thả các bước trong thẻ và hộp chi tiết vẫn dùng HTML5 như cũ.

## Thêm task mới

Nút `+ Thêm task` trên đầu trang dùng chung hộp thoại *Thêm task mới* với lệnh `new-task` và phím `a` (đang mở thì tái sử dụng). Hộp có Tiêu đề bắt buộc hỗ trợ token `#tag`, `!P1`, `@YYYY-MM-DD`, `@mai`; Loại, Ưu tiên P1–P3 (mặc định P2), Hạn (`YYYY-MM-DD`, `MM-DD`, `@mai`/`@tomorrow`) và Tag — ô riêng ghi đè token tương ứng. Enter/Ctrl/Cmd+Enter tạo task với frontmatter đầy đủ vào đầu Chờ làm, Esc huỷ; thêm inline ở làn Chờ làm vẫn giữ và không còn nhảy về đầu trang khi danh sách dài.

## Nhân bản task

Nút icon *Nhân bản task* ở footer hộp chi tiết, mục *Nhân bản task* trong menu `⋯` của thẻ và lệnh *Nhân bản task đang chọn* (`duplicate-task`) tạo task mới từ task đang chọn: file mới lấy mã kế tiếp trong thư mục task và sao chép nguyên văn 4 callout, Các bước, Xong khi cùng mọi field (`type`, `priority`, `due`, `parent`, `domain`, `tags`, `repeat`, …). Chỉ đổi `id:` sang mã mới, `status:` thành `Todo`, `created:` thành hôm nay (nếu có), bỏ dòng `done:` và thay mã cũ trong dòng H1; file gốc không bị chạm. Task mới vào đầu Chờ làm và cả thao tác hoàn tác được bằng một bước Journal. Lệnh bảng lệnh nhân bản thẻ đang focus; chưa chọn thẻ thì báo *Chọn một thẻ trước khi nhân bản.*

## 0.20.0: ghi nhanh, hoàn tác, nhắc hạn, tìm kiếm, sao lưu

- **Ghi nhanh có cú pháp**: trong dòng Inbox hoặc task mới, `#tag`, `!P1`, `@YYYY-MM-DD` và `@mai`/`@tomorrow` được tách thành tags/priority/due khi tạo task; `@Tên` và token sai giữ nguyên trong tiêu đề. Inbox trống hiện đúng một dòng mẹo nhắc cú pháp này, làn backlog trống có dòng dẫn kéo việc.
- **Lịch sử hoàn tác**: nút *Lịch sử* mở danh sách thao tác gần đây, hoàn tác tới bước chọn, làm lại bằng nút hoặc `Mod+Shift+Z`; thao tác mới xoá redo.
- **Nhắc hạn**: task trễ/đến hạn hiện thông báo hệ thống (nếu được phép) và Notice có *Để sau 1 giờ*, *Tối nay*, *Mai*; lựa chọn hoãn được nhớ. Nút *xem* mở danh sách việc trễ hạn/hạn hôm nay (kể cả thẻ bị lọc Backlog ẩn), bấm việc để mở chi tiết.
- **Tìm kiếm**: `Mod+K` tìm theo tiêu đề, bước, callout, nhật ký và Inbox (không phân biệt dấu/hoa thường); từ khoá được tô sáng trong dòng kết quả, dòng dài lấy đoạn quanh chỗ khớp.
- **Trình duyệt sao lưu**: lệnh *Trình duyệt sao lưu…* xem file, bản theo ngày, diff so với file hiện tại và khôi phục (hoàn tác được). Mỗi file giữ tối đa 3 bản mới nhất trong một ngày (cài đặt *Trần bản mỗi ngày*); thư mục ngày cũ hơn *Sao lưu tự động* ngày bị xoá như trước.
- **Khác**: lỗi ghi có nút *Thử lại*; gom lệch trạng thái vào một hộp thoại; Alt+↑/↓ và nút *Chuyển làn* trên màn hẹp; trạng thái *Đang đọc…*; cache/gợi ý/giữ focus-cuộn tối ưu hơn. A11y: thẻ có viền focus-visible (test canh), mọi thao tác ghi đọc nhãn qua vùng `aria-live`, lỗi ghi đọc kèm nhắc *Thử lại*.

## Hộp chi tiết task

- **4 callout** (Chi tiết, Liên kết, Bị chặn, Nhật ký) mỗi cái có ô sửa riêng; chỉ phần thân được sửa, tiền tố `> ` tự thêm/bỏ, tiêu đề và thứ tự giữ nguyên. Thiếu callout thì tạo theo thứ tự mẫu khi có nội dung. Mục lạ ngoài 4 callout giữ nguyên (hiện chỉ đọc). Ctrl/Cmd+Enter hoặc rời ô = lưu, Esc = huỷ. Nhật ký có nút "+ ghi một dòng" thêm `- YYYY-MM-DD: ...`.
- **Bố cục**: tag và task cha nằm ngay dưới tiêu đề; lặp lại nằm ngay dưới thanh trạng thái; **Xong khi** nằm trước **Các bước**; loại và domain nằm trong thanh hành động dưới cùng, sau nút *Nhân bản task*. Không còn mục *Chi tiết khác* gập sẵn; thẻ trên bảng chỉ còn gấp, hạn và tiến độ bước.
- **Loại (`type:`)**: gõ + gợi ý (không phân biệt dấu) từ danh sách trong cài đặt "Danh sách loại task" (mặc định `Dev, Office`) và mọi `type:` đã có trong task / lưu trữ. Gõ loại mới được phép.
- **Domain (`domain:`)**: thư mục hoặc ghi chú trong vault, gợi ý có icon thư mục / file, báo "Là thư mục / Là ghi chú / Chưa thấy". Giá trị lưu là đường dẫn trong vault (vd `domains/japanese`); giá trị cũ (`1.4.7.9-02-poc-autotest`) vẫn nhận ra qua `domains/`.

## Ô nhiều dòng trong task-manager.md

Review tuần là textarea tự giãn: Enter = xuống dòng, Ctrl/Cmd+Enter hoặc rời ô = lưu. Cuối ngày vẫn đọc/ghi được nhiều dòng theo định dạng dưới (nhập trong hộp Kết thúc ngày). Một dòng giữ dạng cũ; nhiều dòng ghi các dòng thụt 2 khoảng trắng dưới nhãn (dòng trống giữa giá trị được giữ):

```
- Xong:
  gửi báo cáo
  - ý a
- Mai làm đầu tiên: review PR

> [!note]- 🧭 Review tuần
> - Làm được:
>   tốt
>   hơn
> - Lần sau đổi gì: ngủ sớm
```

Viết tay `- Xong: a` + dòng thụt `  b` cũng đọc được và sẽ được chuẩn hoá lần lưu sau.

## Phát hành

```
python scripts/bump.py patch        # hoặc minor / major (bản ổn định); thêm --dry-run để xem trước
python scripts/bump.py 0.21.0-beta  # đặt thẳng bản prerelease (không có chữ v)
python build.py --test && node tests/.bundle.js
python build.py --release           # kiểm tra version, build, gom vào dist/<version>/
```

`bump.py` đổi version ở `manifest.json`, `versions.json`, `tests/mock.js`, `tests/cases.js` và chuyển mục *Unreleased* của [CHANGELOG.md](CHANGELOG.md) thành phiên bản mới. Merge vào `main` qua PR rồi gắn tag trên `main` (`git tag -a 0.18.0 -m "Washi Tasks 0.18.0"; git push origin 0.18.0`, hoặc `0.21.0-beta` cho bản thử): GitHub Actions tạo Release, ghi chú lấy từ CHANGELOG; tag có dấu `-` được đánh dấu prerelease và không đặt Latest. Hướng dẫn GitHub + BRAT: [docs/RELEASE.md](docs/RELEASE.md).

Lịch sử thay đổi: [CHANGELOG.md](CHANGELOG.md).

## Giấy phép

[MIT](LICENSE). Font nhúng (Literata, Zen Old Mincho) theo SIL Open Font License 1.1, xem [THIRD_PARTY.md](THIRD_PARTY.md).
