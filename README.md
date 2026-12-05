# Japan Playbook (prototype)

Kênh video ngắn + game 3D dạy cách xử lý tình huống đời thường ở Nhật (konbini, ramen, onsen, đền chùa…).
Dự án độc lập, không liên quan Kanjio/KanjiCrack/Rin.

## Chạy thử trên máy

```powershell
npm install
node server.js
```

Mở http://127.0.0.1:5180/

Thanh công cụ góc phải (chỉ để xem thử, không có trong video):
- **Khung 9:16**: xem khung dọc như video Reels.
- **Romaji**: hiện/ẩn phiên âm Latin.
- **Camera tự do**: kéo chuột để xoay quanh cảnh.
- **Chơi lại**: tải lại tình huống.

## Giọng đọc tiếng Nhật (giọng AI)

Giọng do Microsoft Edge TTS tạo (nhân viên: `ja-JP-NanamiNeural`, người chơi: `ja-JP-KeitaNeural`).
Khi sửa câu thoại trong `scenes/*.json`, tạo lại giọng:

```powershell
python -m pip install --user edge-tts
python tools/make_voices.py scenes/konbini-01.json
```

File ra ở `audio/<scene>/` kèm `manifest.json` (độ dài từng câu). Khi đăng video/game phải ghi rõ là giọng AI.

## Cấu trúc

| File | Vai trò |
| --- | --- |
| `scenes/konbini-01.json` | Kịch bản tình huống (thoại, lựa chọn, giải thích). Cùng file này sẽ dùng cho director mode xuất video. |
| `src/konbini.js` | Dựng cửa hàng hư cấu ひだまりマート (quầy, tủ lạnh, lò vi sóng, biển hiệu). |
| `src/clerk.js` | Nhân viên: mặt là sprite canvas đổi được cảm xúc (neutral / happy / awkward). |
| `src/hands.js` | Tay người chơi + hộp bento (góc nhìn thứ nhất). |
| `src/dialogue.js` | Chạy kịch bản JSON, bong bóng thoại, con dấu hanko 良 / 惜しい, thẻ "Why?". |
| `src/toon.js` | Vật liệu toon, viền đen, bảng màu, vẽ chữ Nhật bằng code (font Noto Sans JP). |
| `src/tween.js` | Hoạt ảnh chạy theo đồng hồ khung hình (để director mode bước từng frame). |

## Nguyên tắc

- Chữ Nhật trên biển hiệu luôn do code vẽ, không dùng AI vẽ chữ.
- Tên chuỗi cửa hàng, thẻ, đền… đều hư cấu.
- Không sao chép nhân vật, màu, con dấu "WRONG WAY" hay kịch bản của kênh khác.
- Kịch bản phải qua người bản xứ duyệt trước khi làm video (`status` trong JSON).

## Bước tiếp theo (chưa làm)

- Director mode: `window.JP.advance()` / `tick(1/30)` → Playwright chụp từng frame → FFmpeg ghép video 9:16.
