# FAST TRACK IVY

Web học theo lộ trình 20 tuần, mỗi tuần 4 kĩ năng: từ vựng Cambridge Reading, Listening và bài đọc luyện tập.

## Sửa nội dung ngay trên GitHub

Mở file cần sửa, bấm biểu tượng bút chì, sửa rồi bấm **Commit changes**. Khoảng 1 đến 2 phút sau web tự cập nhật.

| Muốn sửa | Mở file |
| --- | --- |
| Từ vựng Reading | `data/reading.txt` |
| Từ vựng Listening | `data/listening.txt` |
| Lộ trình từng tuần, đề Writing | `data/curriculum.json` |
| Bài đọc True / False / Not Given | `data/reading-practice.json` |
| Bài học Writing Task 1 | `data/writing-practice.json` |

Mỗi từ là một dòng: `từ tiếng Anh|loại từ|nghĩa tiếng Việt|câu ví dụ (không bắt buộc)`

Mỗi bài bắt đầu bằng một dòng có dấu `@`:
`@mã bài|tên bài|R hoặc L|chủ đề|Pre, While, Post hoặc -|dạng câu hỏi hoặc -|link Wordwall`

Link Wordwall chỉ để lưu, web không hiện link này cho học sinh.

Mục chủ đề và Pre/While/Post ở dòng này chỉ để tham khảo. Bài nằm ở tuần nào là do `curriculum.json` quyết định: mỗi tuần có `reading` và `listening`, trong đó `while`, `post`, `extra` (luyện thêm) là danh sách bài. Mỗi mục là mã bài (`C17T2-P1`, web tự gắn từ vựng cùng mã) hoặc `tên bài|nguồn`.

## Lưu ý

- Mọi nội dung trên web công khai đều có thể được người khác xem.
- Tiến độ của học viên được lưu trong trình duyệt trên máy của học viên.
- Phiên âm lấy từ [ipa-dict](https://github.com/open-dict-data/ipa-dict) (MIT License, © 2016 dohliam), có chỉnh sửa. Từ chưa có trong từ điển thì không hiện phiên âm.

## Đăng nhập giáo viên và học sinh

Khi `IVY_API` trong `lop-config.js` để trống, web chạy như cũ và không cần đăng nhập. Khi có địa chỉ máy chủ, học sinh phải đăng nhập và chỉ thấy bài được giao; giáo viên dùng `giao-vien.html`.

Kết nối lần đầu (chủ tài khoản Google làm):
1. Mở https://script.new, xóa hết nội dung có sẵn, dán toàn bộ `google/lop-hoc.gs`, bấm Lưu.
2. Chọn hàm `caiDat`, bấm Chạy, cho phép quyền. Script tạo một Google Sheet riêng. Mã cài đặt nằm trong Nhật ký thực thi.
3. Triển khai > Tùy chọn triển khai mới > Ứng dụng web. Thực thi dưới danh nghĩa: Tôi. Người có quyền truy cập: Bất kỳ ai.
4. Dán link kết thúc bằng `/exec` vào `IVY_API` trong `lop-config.js`.
5. Mở `giao-vien.html`, bấm "Cài đặt lần đầu", nhập mã và tạo tài khoản giáo viên.

Không chia sẻ Google Sheet và mã script cho học sinh. File: `lop-api.js` (gọi máy chủ), `lop-hoc-sinh.js` (chặn bài chưa giao), `giao-vien.*`, `tao-bai-lop.js` (lưu bài PDF vào kho, mở bài trong kho ra sửa), `google/lop-hoc.gs` (máy chủ).
Nội dung bài có sẵn vẫn nằm trong `data/` của repo công khai, nên việc ẩn bài chưa giao chỉ ở giao diện.

Trang chính chia theo tuần, mỗi tuần (`#w-3`) có 4 kĩ năng (danh sách ở `Lop.KN` trong `lop-api.js`). Giáo viên tạo lớp, thêm học sinh và đặt mật khẩu; học sinh không đổi được. Bài giáo viên thêm được lưu trong Google Sheet, không nằm trong repo. Sửa `google/lop-hoc.gs` thì dán lại vào Apps Script, chạy lại `caiDat`, rồi Triển khai > Quản lý các lần triển khai > Sửa > Phiên bản mới (link giữ nguyên).
