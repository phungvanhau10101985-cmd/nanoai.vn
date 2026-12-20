# Quy tắc sửa lỗi: không đụng vào phần đã OK

Khi sửa lỗi hoặc tối ưu một hành vi cụ thể trong dự án, **chỉ sửa đúng điểm gây lỗi**, **tuyệt đối không đụng vào các phần, nhánh, hàm hay giao diện đang chạy ổn định**.

## Bắt buộc tuân thủ

1. **Sửa tối thiểu, đúng điểm lỗi**
   - Đối chiếu log/dữ liệu thực tế trước khi sửa; xác định đúng nguyên nhân gốc.
   - Ưu tiên bổ sung điều kiện hẹp hoặc guard tách biệt thay vì viết lại, gộp logic hay refactor các hàm dùng chung đang hoạt động tốt.

2. **Không sửa lan ngoài phạm vi**
   - Không thay đổi hành vi mặc định, thứ tự nhánh/clamp, system prompt đang ổn định, layout/CSS vùng khác, hay dọn dẹp/format lại các đoạn code không liên quan.
   - Không chạm vào các file người dùng đang chỉnh sửa dở trong `git status`.

3. **Ưu tiên giữ nguyên hành vi đã OK khi có xung đột**
   - Không sửa đổi kỳ vọng của các test đang đúng để chiều theo code mới.
   - Nếu một thay đổi có nguy cơ ảnh hưởng luồng đã ổn định, chọn phương án cô lập chỉ kích hoạt đúng điều kiện xảy ra lỗi.

4. **Bắt buộc xác minh không hồi quy**
   - Thêm test cho đúng ca lỗi mới, chạy lại toàn bộ bộ test của phần liên quan, `tsc --noEmit` và `eslint` trên file đã sửa.
   - Kiểm tra `git diff` trước khi báo xong để chắc chắn không có thay đổi thừa.
