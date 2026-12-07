# Module `preschool`

- **Vai trò:** Phân hệ Mầm non — tính Tiền Tháng cho phụ huynh học sinh nộp (Phần chung cả lớp + Phần chi tiết từng học sinh) và xuất file Excel (`.xlsx`) có tên sheet là `Thang<N>` (ví dụ `Thang10`).
- **Contract công khai (`index.ts`):** `PreschoolView`, `ClassFeeConfig`, `StudentFeeRow`, `calculateStudentFee`.
- **Phạm vi cấm:** Không import file nội bộ của module khác; mọi công thức toán học nếu hiển thị trên UI chỉ dùng `$...$` + MathJax.
