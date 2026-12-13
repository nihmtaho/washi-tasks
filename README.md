# Washi Tasks

Dashboard task cho vault Obsidian `nihmtaho-vault`. Dữ liệu nằm trong `tasks/task-manager.md` và các file `tasks/items/TASK-xxx.md`.

## Cấu trúc code

| File | Nội dung |
|---|---|
| `src/00-header.js` | hằng số, cài đặt mặc định |
| `src/10-util.js` | ngày tháng, đường dẫn |
| `src/20-markdown.js` | đọc / ghi task-manager.md (kể cả ô nhiều dòng), các bước, markdown trong dòng, file task, 4 callout (`readCallouts`, `applyCallout`, `applyLogEntry`) |
| `src/30-archive.js` | sửa link khi chuyển file vào lưu trữ |
| `src/35-journal.js` | hoàn tác |
| `src/40-suggest.js` | gợi ý link, @tên, và `ListSuggest` (danh sách chọn chung cho loại / domain) |
| `src/45-daily.js` | trạng thái, @tên, nhật ký ngày, done-log, danh mục loại task, tìm thư mục / ghi chú cho domain |
| `src/50-board.js` | bảng chính |
| `src/55-sticky.js` | fusen (ghi chú dán 付): đọc / ghi file, thứ tự, panel trên bảng |
| `src/60-ui.js` | nút icon |
| `src/70-modal.js` | hộp chi tiết task |
| `src/80-plugin.js` | cài đặt, lệnh, plugin |

`main.js` được ghép từ `src/`. Đừng sửa thẳng `main.js`.

## Build và test

```
python build.py          # tạo main.js
python build.py --test   # tạo thêm tests/.bundle.js
node tests/.bundle.js    # chạy test với Obsidian giả lập và dữ liệu mẫu trong tests/fixtures/
python build.py --install "C:\Users\ttruong48\Documents\Obsidians\nihmtaho-vault\.obsidian\plugins\washi-tasks"
```

Có thể đặt biến môi trường `WASHI_PLUGIN_DIR` để chỉ cần gõ `python build.py --install`.

Quy ước: mọi thuộc tính và hàm tự đặt trong lớp kế thừa từ Obsidian (`ItemView`, `Modal`) bắt đầu bằng `wt`, để không trùng tên với Obsidian.

## Mới trong 0.10

- **Nhật ký 記** nằm ở panel bên phải hộp task (dưới 760px thì xếp dưới). Mỗi mục là ngày `MM-DD` + markdown; bấm để sửa (Ctrl/Cmd+Enter hoặc rời ô = lưu, để trống = xoá, có hoàn tác). Ô cuối panel: Enter thêm `- YYYY-MM-DD: nội dung`, Shift+Enter xuống dòng (dòng tiếp theo thụt 2 khoảng trắng). Dữ liệu vẫn trong callout 📓 Nhật ký.
- **Tag**: đọc `tags:` (danh sách hoặc chuỗi) hiện dưới tiêu đề dạng `#tag`; thêm có gợi ý từ `metadataCache.getTags()`, xoá bằng × hoặc Backspace ở ô trống. Lưu thành danh sách YAML (bỏ khoá khi rỗng). Thẻ task trên bảng hiện tối đa 2 tag rồi `+n`.
- **Brainstorming**: mẫu `_templates/brainstorming.md` (bản sao ở `tests/fixtures/_templates/`). Lệnh "Tạo brainstorming mới" hỏi tên chủ đề rồi tạo `brainstroming/<slug>/brainstorming.md` (cài đặt `brainstormFolder`, giữ nguyên lỗi chính tả), điền tiêu đề, ngày, link quay lại; file đã có thì chỉ mở.
- **0.17.0**:
  - **Sao lưu tự động**: trước khi ghi đè, chuyển hay xoá một file, bản cũ được chép vào `.washi/backup/YYYY-MM-DD/` (mỗi file tối đa một bản mỗi 5 phút, giữ 7 ngày). Lệnh *Khôi phục file đang mở từ bản sao lưu*: xem trước, khôi phục, hoàn tác được.
  - **Sức trong ngày**: khi Làm ngay + Hôm nay còn nhiều bước hơn cài đặt (mặc định 10), Hôm nay hiện một dòng nhắc, kèm nút bỏ việc nặng nhất hoặc *Vẫn làm* (ẩn tới mai). Việc chưa chia bước tính 2.
  - **Bí? Bước nhỏ nhất**: trên thẻ Làm ngay và trong hộp chi tiết; bước 5 phút được chèn làm bước kế tiếp.
  - **Kết thúc ngày 60 giây** (nút ở Cuối ngày, phím `d`, lệnh): tick việc xong, chọn việc đầu tiên cho mai, lưu là đóng dấu, ghi Cuối ngày và đưa việc của mai lên đầu Hôm nay.
  - Tách `70-modal.js` thành 70–74 (`wtMixin`).
- **0.16.3**: Chi tiết / Liên kết viết tự do không còn bị hỏng khi lưu. Liên kết không khớp dạng `- Nhãn: giá trị` thì hiện như markdown (thêm mục chỉ nối vào cuối). Chi tiết trộn: mục có nhãn thành hàng, đoạn có tiêu đề/bảng/code/danh sách hiện bằng markdown. Code có dòng trống giữ thành một khối; danh sách lồng giữ đủ cấp.
- **0.16.2**: nút ⤢ / Ctrl+Shift+E mở hộp sửa lớn giữa màn hình, nền mờ. Ctrl+Enter lưu; Esc quay lại ô nhỏ và giữ chữ đang gõ.
- **0.16.1**: Liên kết (panel phải) cũng hiện dạng danh sách `- Nhãn: giá trị`: bấm để sửa, × để bỏ, *Thêm mục* với gợi ý nhãn (Task cha, Domain, Tài liệu, PR…) và gõ `[[` để chọn note. Dòng không nhãn (vd. link https) giữ nguyên. Nút `</>` để sửa markdown.
- **0.16.0**
  - **Chi tiết dạng danh sách**: mỗi mục `**Nhãn:** giá trị` (cách nhau một dòng trống) hiện thành một hàng nhãn / giá trị. Bấm nhãn hoặc giá trị để sửa, × để bỏ, *Thêm mục* để thêm (gợi ý nhãn hay dùng). Đoạn không có nhãn vẫn giữ nguyên. Nút `</>` để sửa dạng markdown khi cần.
  - **Gợi ý task cha**: gõ mã hoặc tên (không dấu) để chọn; không gợi ý chính task đang mở.
  - **Khung sửa markdown** (Liên kết, Bị chặn, Chi tiết dạng markdown): cao tối đa 14rem rồi cuộn; nút ⤢ góc phải hoặc Ctrl+Shift+E để mở rộng lên ~55% chiều cao màn hình.
- **0.15.1**: panel phải của hộp chi tiết giờ là Liên kết + Nhật ký; Chi tiết về lại cột chính (đổi bằng hằng `SIDE_CO` trong src/70-modal.js).
- **0.15.0**: hộp chi tiết task: Chi tiết chuyển sang panel phải cùng Nhật ký. Bấm tiêu đề để gập/mở từng mục; trạng thái được nhớ (`detailFolds` trong cài đặt). Mở cả hai thì Chi tiết tối đa ~45% chiều cao, gập một mục thì mục kia giãn hết chỗ. Panel rộng 340px.
- **0.14.2**: Ctrl/Cmd+Enter lưu ở mọi ô nhiều dòng (fusen, Cuối ngày, Review tuần, Inbox, callout và Nhật ký trong chi tiết, hộp ghi nhanh), kể cả khi bộ gõ tiếng Việt đang ghép chữ hoặc popup gợi ý đang mở. Phím được đăng ký qua Scope của bảng và hộp nên phím tắt Mod+Enter của Obsidian không chặn mất.
- **0.14.1**: nút × trên panel fusen nằm gọn bên phải tiêu đề và ẩn được panel trên desktop (trước đây chỉ đóng được ngăn kéo).
- **0.14.0**
  - **Chế độ tập trung** (`f`, nút ở góc trên, hoặc lệnh *Bật/tắt chế độ tập trung*): chỉ còn thẻ Làm ngay, bước đang làm nổi rõ, bước xong ẩn đi, một ô ghi nhanh vào Inbox. `Esc` hoặc `f` để thoát.
  - **Hẹn giờ gắn với bước**: đồng hồ nhớ bước đang làm. Hết giờ thì hỏi *Xong bước này / Làm tiếp 15 phút / Nghỉ đã* và ghi `⏱ 25 phút: <bước>` vào Nhật ký của task. Dừng sớm cũng ghi số phút đã làm.
  - **Nhắc hạn nhẹ**: vạch đồng bên trái thẻ (đặc = trễ hạn, viền = hạn hôm nay) và một dòng nhỏ ở đầu trang, không popup.
  - **Ghi nhanh từ mọi nơi**: lệnh *Ghi nhanh vào Inbox (ở bất kỳ đâu)* và icon Inbox ở ribbon mở hộp nhỏ, không cần mở bảng. Shift+Enter để ghi tiếp. Lệnh *Ghi đoạn đang chọn vào Inbox* lấy đoạn chọn trong editor kèm link note. Gán phím tắt trong Settings → Hotkeys.
  - **Việc lặp lại**: `repeat:` trong frontmatter (`daily`, `weekdays`, `weekly`, `biweekly`, `monthly`, `yearly`, `every 3 days`, `mỗi 2 tuần`…), chọn trong chi tiết task. Đóng dấu xong thì tạo việc mới ở Chờ làm: mã mới, hạn lần sau, bước bỏ tick, Nhật ký mới. Hoàn tác một lần bỏ cả hai.
  - **Review tuần tự điền**: nút *Điền gợi ý từ tuần này* lấy việc xong (cả trong done-log.md), ngày làm nhiều nhất, số lần và phút tập trung, việc bị chặn, việc trễ hạn. Chỉ thêm dòng còn thiếu, không ghi đè.
- **Tooltip 0.13.0**: chỉ nút chỉ có icon mới hiện tooltip. Ô nhập, panel, chữ bấm để sửa, ô tích bước không còn tooltip; tên của chúng chuyển sang chữ ẩn (`.wt-sr`, `aria-labelledby`) cho trình đọc màn hình. Phần tử mới xuất hiện (ô sửa tại chỗ, markdown render) cũng được xử lý qua MutationObserver. Cần giữ tooltip cho phần tử khác thì đặt `data-wt-tip` (cho `title`).
- **Các bước 0.12.0**: kéo thả để xếp lại các bước, trên thẻ Làm ngay và trong hộp chi tiết (hoặc Alt+↑/↓ khi đang chọn một bước). Dòng thụt vào ngay dưới một bước đi theo bước đó. Hoàn tác bằng `u`.
- **Fusen 0.11.0**: kéo thả để xếp lại tờ (hoặc Alt+↑/↓ khi tờ đang được chọn). Thứ tự lưu ở frontmatter `order:` (1..n); tờ mới chưa có `order` nằm đầu nhóm. Thả lên trên tờ ghim thì ghim, thả dưới tờ thường thì bỏ ghim. Một lần hoàn tác trả lại cả lượt kéo. Bỏ đường kẻ giữa bảng và panel, bỏ tooltip trên tờ, nút "Viết fusen mới" là tập fusen mang màu tờ sắp tạo.
- **Fusen 0.10.1**: panel nằm ở lề trống cạnh cột bảng (cột bảng không dịch chỗ), rộng 260 đến 360px, cao bằng pane, cuộn riêng, cách cột bảng 32px; `stickySide = left` thì ở lề trái. Nếu lề không đủ 260px + 32px khoảng cách thì thành ngăn kéo, mở bằng nút ở đầu bảng hoặc phím `s`. Phím `s` (ở chế độ lề) chỉ bật/tắt bằng `stickyOpen`, không còn ghi `stickySide: hidden`; cài đặt cũ `hidden` được đưa về `right` một lần.
- **Fusen 付**: mỗi ghi chú là một file trong `stickyFolder` (mặc định `tasks/sticky`), tên `fusen-YYYYMMDD-HHmmss.md`, frontmatter `color` (washi | sakura | matcha | sora), `pinned` (true | false), `created`; thân là markdown tự do. Panel cạnh bảng (`stickySide`: left | right | hidden), bật/tắt bằng nút ở đầu bảng hoặc phím `s`; dưới 900px thành ngăn trượt. Ghim lên trước, sau đó theo mới sửa. Bấm để sửa tại chỗ (Ctrl/Cmd+Enter hoặc rời ô = lưu, Esc = huỷ), tick checkbox ghi thẳng vào file, xoá có xác nhận và hoàn tác. Fusen mới để trống sẽ tự bị bỏ.
- **Chân trang** "Washi Tasks vX.Y.Z" cuối bảng và ở đầu tab cài đặt, đọc từ manifest.

## Hộp chi tiết task (0.9)

- **4 callout** (Chi tiết, Liên kết, Bị chặn, Nhật ký) mỗi cái có ô sửa riêng; chỉ phần thân được sửa, tiền tố `> ` tự thêm/bỏ, tiêu đề và thứ tự giữ nguyên. Thiếu callout thì tạo theo thứ tự mẫu khi có nội dung. Mục lạ ngoài 4 callout giữ nguyên (hiện chỉ đọc). Ctrl/Cmd+Enter hoặc rời ô = lưu, Esc = huỷ. Nhật ký có nút "+ ghi một dòng" thêm `- YYYY-MM-DD: ...`.
- **Loại (`type:`)**: gõ + gợi ý (không phân biệt dấu) từ danh sách trong cài đặt "Danh sách loại task" (mặc định `Dev, Office`) và mọi `type:` đã có trong task / lưu trữ. Gõ loại mới được phép.
- **Domain (`domain:`)**: thư mục hoặc ghi chú trong vault, gợi ý có icon thư mục / file, báo "Là thư mục / Là ghi chú / Chưa thấy". Giá trị lưu là đường dẫn trong vault (vd `domains/japanese`); giá trị cũ (`1.4.7.9-02-poc-autotest`) vẫn nhận ra qua `domains/`.

## Ô nhiều dòng trong task-manager.md

Cuối ngày và Review tuần là textarea tự giãn: Enter = xuống dòng, Ctrl/Cmd+Enter hoặc rời ô = lưu. Một dòng giữ dạng cũ; nhiều dòng ghi các dòng thụt 2 khoảng trắng dưới nhãn (dòng trống giữa giá trị được giữ):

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
python build.py --test && node tests/.bundle.js   # test
python build.py --release                          # kiểm tra version, build, gom vào dist/<version>/
git tag 0.17.0 && git push origin 0.17.0           # GitHub Actions tạo Release
```

Đổi version ở 3 chỗ trước khi phát hành: `manifest.json`, `tests/mock.js`, `tests/cases.js`, và thêm mục mới vào README. `--release` dừng nếu thiếu. Hướng dẫn GitHub + BRAT: [docs/RELEASE.md](docs/RELEASE.md).
