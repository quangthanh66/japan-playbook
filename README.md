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
- **Camera tự do**: kéo chuột để xoay quanh cảnh (tay người chơi tạm ẩn).
- **Chơi lại**: tải lại tình huống.

## Giọng đọc tiếng Nhật (giọng AI)

Giọng do Microsoft Edge TTS tạo (nhân viên: `ja-JP-NanamiNeural`, người chơi: `ja-JP-KeitaNeural`).
Khi sửa câu thoại trong `scenes/*.json`, tạo lại giọng:

```powershell
python -m pip install --user edge-tts
python tools/make_voices.py scenes/konbini-01.json
```

File ra ở `audio/<scene>/` kèm `manifest.json` (độ dài từng câu). Khi đăng video/game phải ghi rõ là giọng AI.

## Diễn biến tình huống konbini-01

Chào → đặt hộp cơm lên quầy → nhân viên quét mã (ピッ, màn hình hiện 498円) → hỏi hâm nóng
(nếu có: cầm hộp, đi tới lò, mở cửa, đặt vào, đóng cửa, チン, lấy ra, mang về quầy) → hỏi túi (+3円)
→ báo tiền (498円 / 501円) → trả thẻ (chạm máy) hoặc tiền mặt (đặt vào khay, nhận tiền thối từ khay)
→ nhân viên đưa hàng qua quầy → cảm ơn.

Tiếng bíp, tiếng lò "チン", tiếng xu là âm tổng hợp bằng WebAudio (`src/sfx.js`), không dùng nhạc chuông của chuỗi thật.

## Cấu trúc

| File | Vai trò |
| --- | --- |
| `scenes/konbini-01.json` | Kịch bản tình huống (thoại, lựa chọn, giải thích). Cùng file này sẽ dùng cho director mode xuất video. |
| `src/konbini.js` | Dựng cửa hàng hư cấu ひだまりマート (quầy, tủ lạnh, lò vi sóng, biển hiệu). |
| `src/clerk.js` | Nhân viên: mặt là sprite canvas đổi được cảm xúc; có chân, tay với tới / cầm / đặt đồ, cúi người, đi lại. |
| `src/hands.js` | Tay người chơi + hộp bento, túi nilon, tay đưa thẻ / đồng xu (góc nhìn thứ nhất). |
| `src/sfx.js` | Âm thanh tổng hợp: bíp máy quét, máy quẹt thẻ, chuông lò vi sóng, tiếng xu. |
| `src/dialogue.js` | Chạy kịch bản JSON (`before` = hành động trước câu thoại, `action` = sau lựa chọn), bong bóng thoại, con dấu hanko 良 / 惜しい, thẻ "Vì sao?". |
| `src/toon.js` | Vật liệu toon, viền đen, bảng màu, vẽ chữ Nhật bằng code (font Noto Sans JP). |
| `src/tween.js` | Hoạt ảnh chạy theo đồng hồ khung hình (để director mode bước từng frame). |

## Nguyên tắc

- Chữ Nhật trên biển hiệu luôn do code vẽ, không dùng AI vẽ chữ.
- Tên chuỗi cửa hàng, thẻ, đền… đều hư cấu.
- Không sao chép nhân vật, màu, con dấu "WRONG WAY" hay kịch bản của kênh khác.
- Kịch bản phải qua người bản xứ duyệt trước khi làm video (`status` trong JSON).

## Bước tiếp theo (chưa làm)

- Director mode: `window.JP.paused = true` rồi `JP.tick(1/30)` từng khung → Playwright chụp từng frame → FFmpeg ghép video 9:16.
