# FAST TRACK IVY

Web học theo lộ trình 16 tuần: từ vựng Cambridge Reading, Listening và bài đọc luyện tập.

## Sửa nội dung ngay trên GitHub

Mở file cần sửa, bấm biểu tượng bút chì, sửa rồi bấm **Commit changes**. Khoảng 1 đến 2 phút sau web tự cập nhật.

| Muốn sửa | Mở file |
| --- | --- |
| Từ vựng Reading | `data/reading.txt` |
| Từ vựng Listening | `data/listening.txt` |
| Lộ trình từng tuần, đề Writing | `data/curriculum.json` |
| Bài đọc True / False / Not Given | `data/reading-practice.json` |

Mỗi từ là một dòng: `từ tiếng Anh|loại từ|nghĩa tiếng Việt|câu ví dụ (không bắt buộc)`

Mỗi bài bắt đầu bằng một dòng có dấu `@`:
`@mã bài|tên bài|R hoặc L|chủ đề|Pre, While, Post hoặc -|dạng câu hỏi hoặc -|link Wordwall`

Chủ đề phải trùng với một mã trong mục `topics` của tuần ở `curriculum.json`, ví dụ `art`, `edu`, `env`.

## Lưu ý

- Mọi nội dung trên web công khai đều có thể được người khác xem.
- Tiến độ của học viên được lưu trong trình duyệt trên máy của học viên.
- Phiên âm lấy từ [ipa-dict](https://github.com/open-dict-data/ipa-dict) (MIT License, © 2016 dohliam), có chỉnh sửa. Từ chưa có trong từ điển thì không hiện phiên âm.
