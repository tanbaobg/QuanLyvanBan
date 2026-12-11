export type FeeBillingMode = 'per_day' | 'monthly';

export interface FeeItem {
  id: string;
  name: string;
  /** Đơn giá: theo ngày (nếu per_day) hoặc cả tháng (nếu monthly), đơn vị VNĐ */
  amount: number;
  billingMode: FeeBillingMode;
  /**
   * Mức trừ khi học sinh nghỉ học:
   * - Có ký tự "%" (VD: "100%", "50%", "0%"): trừ theo tỷ lệ % trên tiền ngày nghỉ
   * - Không có ký tự "%" (VD: "20000"): trừ trực tiếp số tiền (VNĐ) cho mỗi ngày nghỉ
   */
  absenceDeductionRule: string;
  /** Giữ tương thích ngược với dữ liệu cũ nếu chưa có absenceDeductionRule */
  absenceDeductionRate?: number;
}

export interface ClassFeeConfig {
  className: string;
  month: number;
  year: number;
  /** Tổng số ngày học của cả lớp trong tháng */
  totalClassDays: number;
  /** Bước làm tròn cho cột tiền nộp cuối (0 = giữ nguyên, 1000 = làm tròn nghìn đồng) */
  roundStep: 0 | 1000;
  feeItems: FeeItem[];
}

export interface StudentFeeRow {
  id: string;
  studentName: string;
  /** Số ngày học thực tế của học sinh */
  attendedDays: number;
  /** Trạng thái tham gia từng khoản thu theo feeItem.id */
  participations: Record<string, boolean>;
  note?: string;
}

export interface StudentFeeResult {
  studentId: string;
  absentDays: number;
  /** Số tiền phải đóng cho từng khoản theo feeItem.id */
  itemAmounts: Record<string, number>;
  /** Cột cuối 1: Tổng tiền chính xác */
  exactTotal: number;
  /** Cột cuối 2: Tiền nộp làm tròn (hoặc thực nộp) */
  payableTotal: number;
}
