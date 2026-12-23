# Thư viện & CMS Quản trị (Vite + React + TypeScript + Tailwind CSS + Firebase + Tiptap)

## Cài đặt & Chạy dự án

1. Cài đặt thư viện:
   ```bash
   npm install
   ```

2. Tạo tệp `.env` từ `.env.example` và điền thông tin Firebase của bạn:
   ```bash
   cp .env.example .env
   ```
   Các biến môi trường cần thiết:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_ADMIN_EMAIL` *(Khuyến nghị: điền duy nhất email quản trị của bạn để khóa quyền vào `/admin`)*

3. Thiết lập trên Firebase Console:
   - **Authentication**: Bật phương thức đăng nhập **Email/Password** và tạo 1 tài khoản duy nhất cho bạn trong tab *Users*.
   - **Firestore Database**: Tạo database và dán nội dung từ tệp `firestore.rules` (thay `your_admin_email@example.com` bằng email của bạn) vào mục **Rules**.

4. Chạy môi trường phát triển:
   ```bash
   npm run dev
   ```
   - Trang thư viện công khai: `http://localhost:5173/`
   - Trang quản trị WordPress-style: `http://localhost:5173/admin`

## Cấu trúc dữ liệu Firestore

- Collection `shelves`:
  - `name` (string): Tên kệ sách
  - `order` (number): Thứ tự hiển thị
  - `createdAt` (Timestamp)

- Collection `books`:
  - `title` (string): Tiêu đề
  - `subtitle` (string): Phụ đề
  - `slug` (string): Đường dẫn thân thiện
  - `shelfId` (string): ID kệ sách liên kết
  - `spineColor` (string): Màu gáy sách (hex)
  - `spineTextColor` (string): Màu chữ gáy sách (hex)
  - `coverImage` (string): URL ảnh bìa
  - `content` (string): Nội dung HTML (bao gồm thẻ `<sup data-footnote-ref="true" data-footnote-id="..." data-footnote-number="1">[1]</sup>`)
  - `footnotes` (Array): `[{ id, number, content }]`
  - `status` (`'draft' | 'published'`): Trạng thái bài viết
  - `createdAt` (Timestamp): Ngày tạo
  - `updatedAt` (Timestamp): Ngày cập nhật
  - Subcollection `books/{bookId}/chapters`:
    - `title` (string): Tên chương
    - `order` (number): Thứ tự chương
    - `content` (string): Nội dung HTML riêng của chương
    - `footnotes` (Array): `[{ id, number, content }]` riêng của chương
    - `status` (`'draft' | 'published'`): Trạng thái chương
    - `createdAt` (Timestamp): Ngày tạo chương
