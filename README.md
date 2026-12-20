# VibeVN Payload starter (Blue Tech 2)

Mẫu khởi đầu cho web AI VibeVN ở **chế độ Payload**, giao diện Blue Tech cho doanh nghiệp và công ty dịch vụ. Có sẵn: hero slider, các khối trang chủ theo field block Payload, menu nhiều cấp, tìm kiếm, giỏ báo giá, form liên hệ/báo giá cấu hình trong admin Payload, nút Zalo/gọi nổi, breadcrumb. App này deploy **một lần** và phục vụ mọi khách dùng mẫu. Nội dung của từng khách nằm trên Payload (Infocom). Khách sửa trong trang quản trị `https://<tên>.infocom.vn/admin`, và web đổi sau vài giây, chậm nhất 60 giây.

## Hệ thiết kế

Blue Tech 2 dành cho doanh nghiệp tư vấn, công nghệ, kế toán, marketing, logistics và đào tạo. Phương án Trust & Authority của UI UX Pro Max dùng nền sáng, gradient nhẹ, ảnh bo góc và icon nét mảnh. Mặc định `--primary` là `#0F172A` và `--accent` là `#0369A1`. Be Vietnam Pro dùng cho tiêu đề để hỗ trợ tiếng Việt đầy đủ, Open Sans dùng cho nội dung.

## Nguồn ảnh mẫu

- `public/images/hero.jpg` · [Coworkers working Together, fauxels](https://www.pexels.com/photo/coworkers-working-together-3184293/)
- `public/images/about.jpg` · [Photo of Three People Smiling While Having a Meeting, fauxels](https://www.pexels.com/photo/photo-of-three-people-smiling-while-having-a-meeting-3184338/)
- `public/images/workshop.jpg` · [A Group of People Having a Meeting in the Office, Kampus Production](https://www.pexels.com/photo/a-group-of-people-having-a-meeting-in-the-office-8190815/)

Ảnh minh họa dưới 300 KB mỗi tệp, sử dụng theo [giấy phép Pexels](https://www.pexels.com/license/).

Chuẩn đầy đủ cho freelancer: `docs/partners/vibevn-content.md` (mục 5) và `docs/partners/prompt-lam-mau-trong-repo.md`.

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
| `lib/vibevn/menu-label.tsx`    | Mục menu có `icon` (Lucide) trong Payload: header desktop chỉ hiện icon, mobile/footer hiện chữ |
| `lib/vibevn/fit-menu.ts`       | Menu do Payload quyết (VibeVN gửi `menus` lúc tạo web): `cleanMenu` (`#` = nhóm), `fitMenu` gom mục thừa vào "Thêm" khi header không đủ chỗ (mobile giữ đủ), `footerMenu` gộp các cột link của menu footer (trống thì lấy menu header), `menuPolicies` lấy cột "Chính sách" của menu footer, thiếu thì lấy trang chính sách có nội dung |
| `components/site-footer.tsx`   | Cột footer thống nhất mọi mẫu: cột 1 công ty (tên, MST, địa chỉ, hotline, email, giờ làm việc, mạng xã hội — có mới hiện), cột link từ menu footer Payload, 9 chính sách chia 2 cột. Mẫu giữ thẻ `<footer>`, màu, trang trí, dòng cuối và truyền logo |
| `lib/vibevn/menu-icons.ts`     | `withIcons`: server kiểm tên icon Lucide (cache 1 ngày), tên không có thì bỏ icon để mục hiện chữ |
| `lib/vibevn/lexical-blocks.tsx` | Khối trong rich text: `mediaContent1Col`…`mediaContent5Col`, `videoEmbed` (CSS: `app/vibevn-richtext.css`) |
| `components/pricing-tables.tsx` | Trang bảng giá `/<routes.pricing>` (`pricing-tables`); chưa có bảng thì 404       |
| `components/rich-sections.tsx` | Thông số kỹ thuật của sản phẩm, đoạn giới thiệu danh mục; rỗng thì không vẽ gì     |
| `app/s/[site]/…`               | Các trang. Đường dẫn giống FE Infocom: `/dich-vu/<slug>`, `/tin-tuc/trang-2`…      |
| `app/api/contact`              | Form liên hệ → Payload, gọi từ server, kèm IP thật của khách                       |
| `app/api/vibevn/revalidate`    | VibeVN báo làm mới cache                                                           |

## Rich text dùng chung

`RichText` vẽ mọi field Lexical: đoạn, tiêu đề (h1 hạ thành h2), danh sách, trích dẫn, canh lề, bảng, ảnh có chú thích, link đã kiểm URL, và hai loại khối người viết chèn giữa bài: bố cục 1–5 cột (`mediaContent1Col`…`mediaContent5Col`) và video (`videoEmbed`). Bố cục, khoảng cách giống web Next.js của Infocom; màu ô chữ lấy `--soft`, `--ink` của mẫu. Không chèn HTML thô: mã nhúng video chỉ được dựng lại thành `<iframe>` khi host nằm trong danh sách cho phép.

**`lib/vibevn` chỉ sửa ở đây (starter)**, chạy `npm test`, rồi chép `lib/vibevn/lexical*.tsx`, `lib/vibevn/fit-menu*.ts`, `lib/vibevn/menu-label*.tsx`, `lib/vibevn/menu-icons*.ts`, `components/site-footer*.tsx`, `components/pricing-tables*.tsx`, `app/vibevn-richtext.css`, `components/rich-sections.tsx` sang mọi mẫu trong `D:\Fdola\vibevn-templates` (import CSS một lần trong `app/layout.tsx`, sau `theme.css`). Chi tiết: `docs/partners/payload-blocks-mapping.md`, mục Rich text.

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
