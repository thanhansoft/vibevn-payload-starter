# VibeVN Payload starter (v2)

Mẫu khởi đầu cho web AI VibeVN ở **chế độ Payload**, giao diện Blue Tech cho doanh nghiệp và công ty dịch vụ. Có sẵn: hero slider, các khối trang chủ theo field block Payload, menu nhiều cấp, tìm kiếm, giỏ báo giá, form liên hệ/báo giá cấu hình trong admin Payload, nút Zalo/gọi nổi, breadcrumb. App này deploy **một lần** và phục vụ mọi khách dùng mẫu. Nội dung của từng khách nằm trên Payload (Infocom). Khách sửa trong trang quản trị `https://<tên>.infocom.vn/admin`, và web đổi sau vài giây, chậm nhất 60 giây.

Chuẩn đầy đủ cho freelancer: `docs/partners/vibevn-content.md` (mục 5) và `docs/partners/payload-template-prompt.md`.

## Cách chạy một request

```
Khách mở minh-phat.vibevn.app
  → Caddy gateway: Host = tpl-payload-starter.vibevn.app, X-Vibevn-Host = minh-phat.vibevn.app
  → middleware: viết lại thành /s/minh-phat.vibevn.app/...
  → resolveSite(): hỏi VibeVN host này là tenant nào (cache 60 s)
  → payloadClient: shell + custom-data + services/news trên core.infocom.vn (tag tenant:<id>, ISR 60 s)
```

Khi khách lưu trong admin, Infocom gửi webhook tới VibeVN. VibeVN gọi `POST /api/vibevn/revalidate` của app này (có ký HMAC), và trang của tenant đó được làm mới.

## Thư mục

| Đường dẫn                      | Việc                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `vibevn.content.json`          | Chữ riêng của mẫu, đồng thời là hình dạng (schema) của form trong admin Payload    |
| `lib/vibevn/payload-client.ts` | Đọc API public của Payload: timeout 5 s, giữ bản cũ khi lỗi, tag cache theo tenant |
| `lib/vibevn/site.ts`           | Tra host ra tenant (qua VibeVN), lấy slug module                                   |
| `lib/vibevn/lexical.tsx`       | Vẽ rich text (Lexical) thành React, không dùng HTML thô                            |
| `app/s/[site]/…`               | Các trang. Đường dẫn giống FE Infocom: `/dich-vu/<slug>`, `/tin-tuc/trang-2`…      |
| `app/api/contact`              | Form liên hệ → Payload, gọi từ server, kèm IP thật của khách                       |
| `app/api/vibevn/revalidate`    | VibeVN báo làm mới cache                                                           |

## Biến môi trường

Xem `.env.example`. Khi deploy trên VibeVN, đặt `PAYLOAD_SITES_SECRET` **đúng bằng** giá trị trong `.env` của VibeVN. Đừng dùng secret do VibeVN tự sinh cho app, vì giá trị đó sẽ không khớp.

## Lệnh

```
npm ci
npm test
npm run build
```

## Ảnh minh họa

- Hero: [fauxels trên Pexels](https://www.pexels.com/photo/photo-of-three-people-smiling-while-having-a-meeting-3184338/).
- Giới thiệu: [Matheus Bertelli trên Pexels](https://www.pexels.com/photo/diverse-team-meeting-in-modern-office-space-29267520/).
