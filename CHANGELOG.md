# Changelog

Mọi thay đổi đáng kể của Washi Tasks. Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), phiên bản theo [SemVer](https://semver.org/lang/vi/).

Ghi thay đổi mới vào mục **Unreleased**. `python scripts/bump.py patch|minor|major` (bản ổn định) hoặc `python scripts/bump.py 0.21.0-beta` (prerelease) chuyển mục đó thành phiên bản mới.

## [Unreleased]

<!-- Chưa có thay đổi. -->

## [0.21.2-beta] - 2026-12-21

Thay đổi sau bản 0.21.1-beta.

### Changed
- Hoạt cảnh kéo thả: ghost và placeholder giờ hiển thị bản xem trước đầy đủ của thẻ đang kéo (tay nắm, mã task, tiêu đề, chip hạn/bước/gấp, `⋯`) trong khung thẻ bo góc; placeholder là thẻ mờ ~38% thay cho ô chữ "thả vào đây"/viền gạch chéo, vẫn giữ FLIP thẻ lân cận, phản hồi hạ cánh và reduced-motion.

## [0.21.1-beta] - 2026-12-21

Thay đổi sau bản 0.21.0-beta.

### Changed
- Hộp chi tiết task: tag và task cha chuyển ngay dưới tiêu đề, lặp lại chuyển ngay dưới thanh trạng thái, loại + domain chuyển vào thanh hành động dưới cùng (sau nút *Nhân bản task*), và **Xong khi** đứng trước **Các bước**; bỏ mục *Chi tiết khác* gập sẵn, giữ nguyên mọi thao tác sửa.
- Danh sách task dài ở 3 làn Backlog, Inbox và Đã xong có `max-height` + cuộn dọc bên trong; nút *Hiện thêm*/*Thu gọn* vẫn nằm ngoài vùng cuộn của làn.
- Hoạt cảnh kéo thả dễ đoán hơn: placeholder tại vị trí sắp thả hiển thị tên thẻ đang kéo và cao bằng thẻ gốc; các thẻ lân cận trượt mượt bằng FLIP khi placeholder đổi chỗ; thẻ vừa thả có phản hồi hạ cánh nhẹ; `prefers-reduced-motion` tắt các hoạt cảnh này nhưng vẫn thả đúng vị trí.

### Fixed
- Hộp chi tiết task không vẽ lại khi file và trạng thái không đổi, bỏ qua lần đọc cũ về muộn và chỉ dựng markdown mục *Nội dung khác* khi mở ra.

## [0.21.0-beta] - 2026-12-17

Thay đổi kể từ 0.20.0.

### Added
- Lọc toàn bảng theo tag/type/domain từ thanh lọc Backlog (kết hợp AND với tìm theo tên/mã, không phân biệt dấu/hoa thường): 3 select lấy option từ metadata task đang hoạt động, nút *Xoá lọc*, dòng tổng kết `Đang lọc: x/y việc`/báo không khớp; lọc text áp thêm cho Inbox, lọc tag/type/domain không ảnh hưởng Inbox, mục Đã xong giữ nguyên; state là tạm trong phiên, không ghi file hay cài đặt; `j`/`k` và kéo thả bỏ qua thẻ đang ẩn.
- Kéo thả thẻ bằng pointer events cho chuột/bút/cảm ứng: kéo chuột từ thân thẻ sau ngưỡng 6px, cảm ứng chỉ bắt đầu từ tay nắm `.wt-drag-handle` nên không cướp cuộn trang; kéo đổi làn được ở mọi bề rộng, kể cả 390px, và nút *Chuyển làn* vẫn giữ làm phương án dự phòng. Thả vẫn giữ nguyên ngữ nghĩa `wtMove` (Làm ngay, Hôm nay tối đa 3, 3 làn backlog, Đã xong qua `wtComplete`, status và Journal/undo).
- Hoạt cảnh kéo thả: ghost `.wt-drag-ghost` theo `translate3d`, zone đích sáng `.is-over`, placeholder `.wt-drop-placeholder` đúng vị trí trong Hôm nay/backlog; `pointercancel`, `Escape`, `lostpointercapture` và mất focus cửa sổ hủy kéo không đổi dữ liệu; `prefers-reduced-motion` tắt transition/xoay/animation của ghost/placeholder.
- Trần bản sao lưu mỗi ngày mỗi file (`backupKeepPerDay`, mặc định 3, cài đặt *Trần bản mỗi ngày*): sau mỗi lần ghi, bản dư trong ngày bị xoá, giữ N bản mới nhất; retention theo ngày và trình duyệt sao lưu giữ nguyên.
- A11y bảng: test canh rule focus-visible của thẻ; mọi thao tác ghi đọc nhãn lên vùng `aria-live` (lỗi ghi đọc kèm nhắc nút *Thử lại*); thanh a11y trong `CONSTRAINTS.md` nâng theo duyệt của chủ dự án.
- Hộp thoại *Thêm task mới* mở từ nút `+ Thêm task` trên đầu trang, lệnh `new-task` hoặc phím `a` (đang mở thì tái sử dụng): nhập Tiêu đề có token `#tag`/`!P1`/`@YYYY-MM-DD`/`@mai`, Loại, Ưu tiên P1–P3, Hạn (`YYYY-MM-DD`, `MM-DD`, `@mai`/`@tomorrow`) và Tag; ô riêng ghi đè token tương ứng, Enter/Ctrl/Cmd+Enter tạo task qua `createTaskFile` với frontmatter đầy đủ, vào đầu Chờ làm và hoàn tác được bằng một bước Journal. Ô thêm inline ở làn Chờ làm vẫn giữ.
- Nhân bản task có callout và các bước: nút icon *Nhân bản task* ở footer hộp chi tiết, mục *Nhân bản task* trong menu ⋯ và lệnh *Nhân bản task đang chọn* (`duplicate-task`) tạo file mã kế tiếp sao chép nguyên văn 4 callout/Các bước/Xong khi/field, đổi `id`/`status: Todo`/`created` (bỏ `done:`) và H1, thêm vào đầu Chờ làm; cả thao tác hoàn tác được bằng một bước Journal, file nguồn không đổi.

### Changed
- Quy trình phát hành hỗ trợ prerelease SemVer dạng `x.y.z-beta` (không có chữ `v`): `bump.py`/`build.py` chấp nhận hậu tố, workflow tạo GitHub Release đánh dấu prerelease và không Latest; `patch`/`minor`/`major` vẫn tạo bản ổn định.
- Làn Backlog thu gọn còn tối đa 12 thẻ đầu mỗi làn khi không lọc, kèm nút *Hiện thêm N việc*/*Thu gọn* (DOM vẫn giữ đủ thẻ, chỉ ẩn bằng `hidden`); khi có bộ lọc bỏ giới hạn 12 để thấy mọi thẻ khớp; xoá lọc về thu gọn trừ làn đã mở. Cập nhật case test 500 thẻ cho hành vi mới: mặc định 12 thẻ hiện + `12/501` + *Hiện thêm 489 việc*, lọc thẻ cuối làn vẫn thấy, Esc về 12, Hiện thêm/Thu gọn đúng.
- Thay kéo thả HTML5 trên thẻ bảng bằng pointer events (kéo thả các bước trong `src/60-ui.js` giữ nguyên): tay nắm kéo gọn trên desktop, vùng chạm 40×40px ở màn ≤600px và `pointer: coarse`; chặn đúng một click kế tiếp sau kéo thật để không mở nhầm sửa inline/đóng dấu xong, còn click control thường không bị nuốt.
- Thẻ ngoài màn hình không tốn layout/paint: `.wt-card` dùng `content-visibility: auto` (kèm `contain-intrinsic-size` giữ thanh cuộn ổn định) — bảng với hàng trăm thẻ cuộn mượt hơn, hành vi kéo thả/lọc/focus không đổi.
- Làn trống tự hướng dẫn: Inbox rỗng hiện mẹo cú pháp `#tag`/`!P1`/`@mai`; làn backlog Đang làm/Chờ làm trống có dòng dẫn kéo việc (Bị chặn giữ "Không có gì bị chặn."), làn có thẻ không hiện chữ.
- Tìm kiếm `Mod+K` tô sáng từ khoá trong dòng kết quả (gõ không dấu vẫn tô đúng chỗ chữ có dấu) và đoạn trích dòng dài lấy quanh chỗ khớp kèm `…` thay vì luôn cắt 160 ký tự đầu.

### Fixed
- Kéo thả khi đang lọc/thu gọn quy đổi chỉ số hiển thị sang chỉ số mảng model nên thẻ ẩn không còn làm lệch vị trí thả; thả cuối danh sách hiện vẫn giữ thẻ ẩn phía sau.
- Lọc text Inbox chỉ đọc chữ tiêu đề `.wt-title` (fallback khi thiếu), không còn khớp nhầm chữ trên nút *thành task* hoặc *xoá*.
- Thử lại sau lỗi ghi giữ lại thao tác Journal hiện tại (gồm file mới `created`), nên một lần hoàn tác sau *Thử lại* vẫn xoá file task mới và khôi phục `task-manager.md`/model cho cả thêm task mới lẫn nhân bản.
- Nút *xem* ở dòng nhắc hạn mở hộp danh sách đủ việc trễ hạn và hạn hôm nay từ model (kể cả thẻ đang bị lọc Backlog ẩn), xếp việc trễ lâu nhất trước, bấm dòng mở chi tiết, đóng bằng nút *Đóng* hoặc Esc; xem danh sách không ghi file hay cài đặt.
- Thêm task inline trong làn Chờ làm không còn nhảy trang về đầu khi danh sách dài: vị trí cuộn được khôi phục sau khi vẽ lại/focus (kể cả khi có `refocus`/`editReq`), và blur muộn của ô cũ đã bị thay DOM không còn tắt `addingTask` hay đóng ô mới.

## [0.20.0] - 2026-12-16

Thay đổi cho bản 0.20.0.

### Added
- Khi ghi file lỗi, thông báo tiếng Việt nêu rõ file và có nút *Thử lại*; thao tác vừa làm vẫn còn trên bảng để thử lại. Mỗi lần ghi thành công có toast *Hoàn tác (u)* nêu tên thao tác.
- Gom các file task lệch trạng thái với bảng vào một hộp thoại chung: xử lý cả lượt *Theo file* / *Theo bảng* hoặc *Xem từng cái*.
- Bàn phím: Alt+↑/↓ chuyển task đang chọn sang làn kế cận; vùng `aria-live` đọc thông báo hết hẹn giờ; `prefers-reduced-motion` tắt mọi hoạt cảnh trong bảng và hộp thoại.
- Bảng có trạng thái *Đang đọc…* khi tải file và phân biệt rõ chưa có file, file rỗng chưa có việc, đang tải.
- Màn hẹp ≤600px: bảng xuống một cột, mỗi thẻ có nút *Chuyển làn* thay kéo thả (Alt+↑/↓ cũng chuyển làn), vùng chạm tối thiểu 40px.
- Ghi nhanh có cú pháp: `#tag`, `!P1`, `@YYYY-MM-DD` hoặc `@mai`/`@tomorrow` trong dòng Inbox/task mới được tách thành tags/priority/due khi tạo task; `@Tên` và token sai giữ nguyên trong tiêu đề.
- Lịch sử hoàn tác nhiều bước: nút *Lịch sử* trên bảng mở danh sách thao tác gần đây, hoàn tác tới bước chọn, làm lại (redo) bằng nút hoặc `Mod+Shift+Z`; thao tác mới xoá redo.
- Nhắc hạn trễ/đến hạn: thông báo hệ thống (nếu được phép) và Notice trong app kèm *Để sau 1 giờ*, *Tối nay*, *Mai*; lưu thời điểm hoãn và không nhắc lặp trong ngày.
- Tìm kiếm toàn cục `Mod+K`: tìm theo tiêu đề, bước, callout, nhật ký và Inbox (không phân biệt dấu/hoa thường), chọn kết quả task mở hộp chi tiết; có lệnh *Tìm kiếm task*.
- Trình duyệt sao lưu (*Trình duyệt sao lưu…*): chọn file có bản sao lưu, xem các bản theo ngày, xem trước diff so với file hiện tại và khôi phục (hoàn tác được).

### Changed
- `wtLoadInfo` cache theo đường dẫn + mtime/kích thước của file task, chỉ đọc lại file đã đổi (fallback đọc lại khi adapter không có `stat`); commit không vẽ lại bảng lần hai khi thông tin không đổi.
- Vẽ lại bảng giữ vị trí cuộn, focus và vùng chọn của ô đang gõ thay vì nhảy về đầu.
- Gợi ý `@tên` / `[[note]]` / loại / domain debounce 80ms khi gõ và dùng cache danh sách note/người trong phiên, xoá cache khi vault thay đổi.
- Vòng kiểm tra định kỳ bỏ qua đọc `task-manager.md` khi `mtime`/kích thước không đổi (fallback đọc lại nếu adapter không có `stat`); danh sách sao lưu được cache dùng chung cho `list`/`listAll` và xoá cache khi ghi/dọn.
- Token CSS dùng chung cho thời lượng/easing, transition nhẹ cho thẻ/làn/gập mở, `prefers-reduced-motion` phủ toàn bộ; tách helper focus/info của bảng sang `src/51-board-util.js`.

## [0.19.0] - 2026-12-15

Tinh gọn Washi Tasks cho người ADHD và thêm lọc nhanh trong Backlog.

### Added
- Ô lọc/tìm nhanh trong Backlog: lọc theo tên hoặc mã task (không phân biệt dấu/hoa thường), đếm kết quả ở tiêu đề và từng làn, báo "Không có việc khớp.", giữ từ khoá khi bảng vẽ lại và Esc để xoá lọc; `j`/`k` bỏ qua thẻ đang ẩn.
- Thông báo hệ thống khi hết hẹn giờ tập trung (nếu trình duyệt/Electron đã cho phép) và thời gian còn lại hiện trên thanh trạng thái.
- Ngày mới tự đưa việc "Mai làm đầu tiên" vào Làm ngay khi ô đó đang trống và việc còn được giữ trong Hôm nay.

### Changed
- **Tinh gọn cho người ADHD**: bảng chính chỉ còn Làm ngay, Hôm nay, Inbox, Backlog, nút Kết thúc ngày và Review tuần gập sẵn; hộp chi tiết gập loại/domain/tag/task cha/lặp lại/Xong khi trong "Chi tiết khác"; thẻ chỉ còn gấp, hạn và tiến độ bước; bảng phím tắt chỉ liệt kê phím lõi.
- Kết thúc ngày chỉ còn một chỗ trong hộp thoại, bỏ đồng hồ đếm ngược 60 giây, lưu được khi bỏ trống.
- Bỏ cài đặt `focusLog`, `dayCapacity`, `loadOk`; bỏ test của các tính năng đã xoá, suite còn 480 kiểm tra, vẫn `0 lỗi`.
- Cài đặt cũ không cần migration; file `task-manager.md`, file task và dữ liệu cũ trong vault giữ nguyên.

### Removed
- Fusen (panel ghi chú dán), lệnh/template brainstorming, mục Domains & nguồn trên bảng, nút điền gợi ý Review tuần, đoạn hint dài và footer phiên bản trên bảng.
- Dữ liệu cũ trong vault (file fusen, brainstorming, mục nguồn, Review tuần, Xong khi) vẫn được giữ nguyên khi đọc/ghi lại.

## [0.18.1] - 2026-12-13

- Release có thêm `washi-tasks-<version>.zip` (thư mục `washi-tasks/` gồm 3 file) để cài tay: giải nén vào `<vault>/.obsidian/plugins/`. 3 file rời vẫn giữ cho BRAT và Obsidian.

## [0.18.0] - 2026-12-13

- **Khởi tạo vault mới**: bảng chưa có `task-manager.md` hiện màn hình chào mừng với nút *Tạo file mẫu*, kèm lệnh *Khởi tạo Washi Tasks*. Tạo `task-manager.md`, mẫu task và mẫu brainstorming theo đường dẫn trong cài đặt, link tương đối tính sẵn. Không bao giờ ghi đè file có sẵn; hoàn tác được.
- Thiếu file mẫu task thì task mới dùng mẫu dựng sẵn đầy đủ (Xong khi, Các bước, Chi tiết, Liên kết, Bị chặn, Nhật ký) thay vì bản tối giản.

## [0.17.0] - 2026-12-13

- **Sao lưu tự động**: trước khi ghi đè, chuyển hay xoá một file, bản cũ được chép vào `.washi/backup/YYYY-MM-DD/` (mỗi file tối đa một bản mỗi 5 phút, giữ 7 ngày). Lệnh *Khôi phục file đang mở từ bản sao lưu*: xem trước, khôi phục, hoàn tác được.
- **Sức trong ngày**: khi Làm ngay + Hôm nay còn nhiều bước hơn cài đặt (mặc định 10), Hôm nay hiện một dòng nhắc, kèm nút bỏ việc nặng nhất hoặc *Vẫn làm* (ẩn tới mai). Việc chưa chia bước tính 2.
- **Bí? Bước nhỏ nhất**: trên thẻ Làm ngay và trong hộp chi tiết; bước 5 phút được chèn làm bước kế tiếp.
- **Kết thúc ngày 60 giây** (nút ở Cuối ngày, phím `d`, lệnh): tick việc xong, chọn việc đầu tiên cho mai, lưu là đóng dấu, ghi Cuối ngày và đưa việc của mai lên đầu Hôm nay.
- Tách `70-modal.js` thành 70–74 (`wtMixin`).

## [0.16.3]

- Chi tiết / Liên kết viết tự do không còn bị hỏng khi lưu. Liên kết không khớp dạng `- Nhãn: giá trị` thì hiện như markdown (thêm mục chỉ nối vào cuối). Chi tiết trộn: mục có nhãn thành hàng, đoạn có tiêu đề/bảng/code/danh sách hiện bằng markdown. Code có dòng trống giữ thành một khối; danh sách lồng giữ đủ cấp.

## [0.16.2]

- nút ⤢ / Ctrl+Shift+E mở hộp sửa lớn giữa màn hình, nền mờ. Ctrl+Enter lưu; Esc quay lại ô nhỏ và giữ chữ đang gõ.

## [0.16.1]

- Liên kết (panel phải) cũng hiện dạng danh sách `- Nhãn: giá trị`: bấm để sửa, × để bỏ, *Thêm mục* với gợi ý nhãn (Task cha, Domain, Tài liệu, PR…) và gõ `[[` để chọn note. Dòng không nhãn (vd. link https) giữ nguyên. Nút `</>` để sửa markdown.

## [0.16.0]

- **Chi tiết dạng danh sách**: mỗi mục `**Nhãn:** giá trị` (cách nhau một dòng trống) hiện thành một hàng nhãn / giá trị. Bấm nhãn hoặc giá trị để sửa, × để bỏ, *Thêm mục* để thêm (gợi ý nhãn hay dùng). Đoạn không có nhãn vẫn giữ nguyên. Nút `</>` để sửa dạng markdown khi cần.
- **Gợi ý task cha**: gõ mã hoặc tên (không dấu) để chọn; không gợi ý chính task đang mở.
- **Khung sửa markdown** (Liên kết, Bị chặn, Chi tiết dạng markdown): cao tối đa 14rem rồi cuộn; nút ⤢ góc phải hoặc Ctrl+Shift+E để mở rộng lên ~55% chiều cao màn hình.

## [0.15.1]

- panel phải của hộp chi tiết giờ là Liên kết + Nhật ký; Chi tiết về lại cột chính (đổi bằng hằng `SIDE_CO` trong src/70-modal.js).

## [0.15.0]

- hộp chi tiết task: Chi tiết chuyển sang panel phải cùng Nhật ký. Bấm tiêu đề để gập/mở từng mục; trạng thái được nhớ (`detailFolds` trong cài đặt). Mở cả hai thì Chi tiết tối đa ~45% chiều cao, gập một mục thì mục kia giãn hết chỗ. Panel rộng 340px.

## [0.14.2]

- Ctrl/Cmd+Enter lưu ở mọi ô nhiều dòng (fusen, Cuối ngày, Review tuần, Inbox, callout và Nhật ký trong chi tiết, hộp ghi nhanh), kể cả khi bộ gõ tiếng Việt đang ghép chữ hoặc popup gợi ý đang mở. Phím được đăng ký qua Scope của bảng và hộp nên phím tắt Mod+Enter của Obsidian không chặn mất.

## [0.14.1]

- nút × trên panel fusen nằm gọn bên phải tiêu đề và ẩn được panel trên desktop (trước đây chỉ đóng được ngăn kéo).

## [0.14.0]

- **Chế độ tập trung** (`f`, nút ở góc trên, hoặc lệnh *Bật/tắt chế độ tập trung*): chỉ còn thẻ Làm ngay, bước đang làm nổi rõ, bước xong ẩn đi, một ô ghi nhanh vào Inbox. `Esc` hoặc `f` để thoát.
- **Hẹn giờ gắn với bước**: đồng hồ nhớ bước đang làm. Hết giờ thì hỏi *Xong bước này / Làm tiếp 15 phút / Nghỉ đã* và ghi `⏱ 25 phút: <bước>` vào Nhật ký của task. Dừng sớm cũng ghi số phút đã làm.
- **Nhắc hạn nhẹ**: vạch đồng bên trái thẻ (đặc = trễ hạn, viền = hạn hôm nay) và một dòng nhỏ ở đầu trang, không popup.
- **Ghi nhanh từ mọi nơi**: lệnh *Ghi nhanh vào Inbox (ở bất kỳ đâu)* và icon Inbox ở ribbon mở hộp nhỏ, không cần mở bảng. Shift+Enter để ghi tiếp. Lệnh *Ghi đoạn đang chọn vào Inbox* lấy đoạn chọn trong editor kèm link note. Gán phím tắt trong Settings → Hotkeys.
- **Việc lặp lại**: `repeat:` trong frontmatter (`daily`, `weekdays`, `weekly`, `biweekly`, `monthly`, `yearly`, `every 3 days`, `mỗi 2 tuần`…), chọn trong chi tiết task. Đóng dấu xong thì tạo việc mới ở Chờ làm: mã mới, hạn lần sau, bước bỏ tick, Nhật ký mới. Hoàn tác một lần bỏ cả hai.
- **Review tuần tự điền**: nút *Điền gợi ý từ tuần này* lấy việc xong (cả trong done-log.md), ngày làm nhiều nhất, số lần và phút tập trung, việc bị chặn, việc trễ hạn. Chỉ thêm dòng còn thiếu, không ghi đè.

## [0.13.0]

- **Tooltip**: chỉ nút chỉ có icon mới hiện tooltip. Ô nhập, panel, chữ bấm để sửa, ô tích bước không còn tooltip; tên của chúng chuyển sang chữ ẩn (`.wt-sr`, `aria-labelledby`) cho trình đọc màn hình. Phần tử mới xuất hiện (ô sửa tại chỗ, markdown render) cũng được xử lý qua MutationObserver. Cần giữ tooltip cho phần tử khác thì đặt `data-wt-tip` (cho `title`).

## [0.12.0]

- **Các bước**: kéo thả để xếp lại các bước, trên thẻ Làm ngay và trong hộp chi tiết (hoặc Alt+↑/↓ khi đang chọn một bước). Dòng thụt vào ngay dưới một bước đi theo bước đó. Hoàn tác bằng `u`.

## [0.11.0]

- **Fusen**: kéo thả để xếp lại tờ (hoặc Alt+↑/↓ khi tờ đang được chọn). Thứ tự lưu ở frontmatter `order:` (1..n); tờ mới chưa có `order` nằm đầu nhóm. Thả lên trên tờ ghim thì ghim, thả dưới tờ thường thì bỏ ghim. Một lần hoàn tác trả lại cả lượt kéo. Bỏ đường kẻ giữa bảng và panel, bỏ tooltip trên tờ, nút "Viết fusen mới" là tập fusen mang màu tờ sắp tạo.

## [0.10.1]

- **Fusen**: panel nằm ở lề trống cạnh cột bảng (cột bảng không dịch chỗ), rộng 260 đến 360px, cao bằng pane, cuộn riêng, cách cột bảng 32px; `stickySide = left` thì ở lề trái. Nếu lề không đủ 260px + 32px khoảng cách thì thành ngăn kéo, mở bằng nút ở đầu bảng hoặc phím `s`. Phím `s` (ở chế độ lề) chỉ bật/tắt bằng `stickyOpen`, không còn ghi `stickySide: hidden`; cài đặt cũ `hidden` được đưa về `right` một lần.

## [0.10.0]

- **Nhật ký 記** nằm ở panel bên phải hộp task (dưới 760px thì xếp dưới). Mỗi mục là ngày `MM-DD` + markdown; bấm để sửa (Ctrl/Cmd+Enter hoặc rời ô = lưu, để trống = xoá, có hoàn tác). Ô cuối panel: Enter thêm `- YYYY-MM-DD: nội dung`, Shift+Enter xuống dòng (dòng tiếp theo thụt 2 khoảng trắng). Dữ liệu vẫn trong callout 📓 Nhật ký.
- **Tag**: đọc `tags:` (danh sách hoặc chuỗi) hiện dưới tiêu đề dạng `#tag`; thêm có gợi ý từ `metadataCache.getTags()`, xoá bằng × hoặc Backspace ở ô trống. Lưu thành danh sách YAML (bỏ khoá khi rỗng). Thẻ task trên bảng hiện tối đa 2 tag rồi `+n`.
- **Brainstorming**: mẫu `_templates/brainstorming.md` (bản sao ở `tests/fixtures/_templates/`). Lệnh "Tạo brainstorming mới" hỏi tên chủ đề rồi tạo `brainstroming/<slug>/brainstorming.md` (cài đặt `brainstormFolder`, giữ nguyên lỗi chính tả), điền tiêu đề, ngày, link quay lại; file đã có thì chỉ mở.
- **Fusen 付**: mỗi ghi chú là một file trong `stickyFolder` (mặc định `tasks/sticky`), tên `fusen-YYYYMMDD-HHmmss.md`, frontmatter `color` (washi | sakura | matcha | sora), `pinned` (true | false), `created`; thân là markdown tự do. Panel cạnh bảng (`stickySide`: left | right | hidden), bật/tắt bằng nút ở đầu bảng hoặc phím `s`; dưới 900px thành ngăn trượt. Ghim lên trước, sau đó theo mới sửa. Bấm để sửa tại chỗ (Ctrl/Cmd+Enter hoặc rời ô = lưu, Esc = huỷ), tick checkbox ghi thẳng vào file, xoá có xác nhận và hoàn tác. Fusen mới để trống sẽ tự bị bỏ.
- **Chân trang** "Washi Tasks vX.Y.Z" cuối bảng và ở đầu tab cài đặt, đọc từ manifest.

## [0.9.0]

- **4 callout** (Chi tiết, Liên kết, Bị chặn, Nhật ký) mỗi cái có ô sửa riêng; chỉ phần thân được sửa, tiền tố `> ` tự thêm/bỏ, tiêu đề và thứ tự giữ nguyên. Thiếu callout thì tạo theo thứ tự mẫu khi có nội dung. Mục lạ ngoài 4 callout giữ nguyên (hiện chỉ đọc). Ctrl/Cmd+Enter hoặc rời ô = lưu, Esc = huỷ. Nhật ký có nút "+ ghi một dòng" thêm `- YYYY-MM-DD: ...`.
- **Loại (`type:`)**: gõ + gợi ý (không phân biệt dấu) từ danh sách trong cài đặt "Danh sách loại task" (mặc định `Dev, Office`) và mọi `type:` đã có trong task / lưu trữ. Gõ loại mới được phép.
- **Domain (`domain:`)**: thư mục hoặc ghi chú trong vault, gợi ý có icon thư mục / file, báo "Là thư mục / Là ghi chú / Chưa thấy". Giá trị lưu là đường dẫn trong vault (vd `domains/japanese`); giá trị cũ (`1.4.7.9-02-poc-autotest`) vẫn nhận ra qua `domains/`.
- **Cuối ngày / Review tuần** nhiều dòng: textarea tự giãn, Enter xuống dòng, Ctrl/Cmd+Enter lưu.

## [0.8.0]

- Phát hiện lệch giữa bảng và file task (banner *Theo file / Theo bảng*), hoàn tác (`u`, Ctrl+Z), banner ngày mới, hẹn giờ tập trung 15/25 phút, gợi ý @tên, phím tắt, lệnh dọn Đã xong và bắt đầu ngày mới.

## [0.1.0 – 0.7.x]

- Bảng đọc / ghi `task-manager.md`, kéo thả giữa Làm ngay, Hôm nay, các làn và Đã xong; sửa tại chỗ; Inbox; tạo task từ mẫu; checklist các bước; lưu trữ task đã xong; hộp chi tiết task; giao diện washi sáng / mực đêm tối.

[Unreleased]: https://github.com/nihmtaho/washi-tasks/compare/0.21.2-beta...HEAD
[0.21.2-beta]: https://github.com/nihmtaho/washi-tasks/compare/0.21.1-beta...0.21.2-beta
[0.21.1-beta]: https://github.com/nihmtaho/washi-tasks/compare/0.21.0-beta...0.21.1-beta
[0.21.0-beta]: https://github.com/nihmtaho/washi-tasks/compare/0.20.0...0.21.0-beta
[0.20.0]: https://github.com/nihmtaho/washi-tasks/compare/0.19.0...0.20.0
[0.19.0]: https://github.com/nihmtaho/washi-tasks/compare/0.18.1...0.19.0
[0.18.1]: https://github.com/nihmtaho/washi-tasks/compare/0.18.0...0.18.1
[0.18.0]: https://github.com/nihmtaho/washi-tasks/compare/0.17.0...0.18.0
[0.17.0]: https://github.com/nihmtaho/washi-tasks/releases/tag/0.17.0
