import * as XLSX from 'xlsx';
import { calculateStudentFee, parseAbsenceDeduction } from './feeCalculator';
import { ClassFeeConfig, StudentFeeRow } from './types';

export function exportMonthlyFeeExcel(
  config: ClassFeeConfig,
  students: StudentFeeRow[],
): void {
  const sheetName = `Thang${config.month}`;
  const rows: Array<Array<string | number>> = [];

  // Phần 1: Thông tin chung cả lớp
  rows.push([`BẢNG TÍNH TIỀN THÁNG ${config.month}/${config.year} - ${config.className.toUpperCase()}`]);
  rows.push(['Số ngày học chung cả lớp:', config.totalClassDays, 'ngày']);
  rows.push([]);
  rows.push(['PHẦN CHUNG CÁC KHOẢN THU']);
  rows.push(['Tên khoản thu', 'Đơn giá (VNĐ)', 'Cách tính', 'Mức trừ khi nghỉ']);

  for (const item of config.feeItems) {
    const parsed = parseAbsenceDeduction(item.absenceDeductionRule, item.absenceDeductionRate);
    const ruleLabel =
      parsed.mode === 'percent'
        ? `${Math.round(parsed.value * 100)}%`
        : `${parsed.value.toLocaleString('vi-VN')} đ/ngày`;
    rows.push([
      item.name,
      item.amount,
      item.billingMode === 'per_day' ? 'Theo ngày' : 'Trọn tháng',
      ruleLabel,
    ]);
  }

  rows.push([]);
  rows.push(['PHẦN CHI TIẾT HỌC SINH']);

  // Header bảng chi tiết
  const detailHeader: string[] = ['STT', 'Họ và tên học sinh', 'Ngày học', 'Ngày nghỉ'];
  for (const item of config.feeItems) {
    detailHeader.push(`TG ${item.name}`);
    detailHeader.push(item.name);
  }
  detailHeader.push('Tổng tiền (VNĐ)');
  detailHeader.push('Tiền phụ huynh nộp (VNĐ)');
  rows.push(detailHeader);

  let grandExactTotal = 0;
  let grandPayableTotal = 0;
  const itemTotals: Record<string, number> = {};
  for (const item of config.feeItems) {
    itemTotals[item.id] = 0;
  }

  students.forEach((student, idx) => {
    const res = calculateStudentFee(config, student);
    grandExactTotal += res.exactTotal;
    grandPayableTotal += res.payableTotal;

    const rowData: Array<string | number> = [
      idx + 1,
      student.studentName,
      student.attendedDays,
      res.absentDays,
    ];

    for (const item of config.feeItems) {
      const joined = student.participations[item.id] ?? true;
      const amt = res.itemAmounts[item.id] ?? 0;
      itemTotals[item.id] += amt;
      rowData.push(joined ? 'Có' : 'Không');
      rowData.push(amt);
    }

    rowData.push(res.exactTotal);
    rowData.push(res.payableTotal);
    rows.push(rowData);
  });

  // Dòng tổng cộng
  const totalRow: Array<string | number> = ['', 'TỔNG CỘNG', '', ''];
  for (const item of config.feeItems) {
    totalRow.push('');
    totalRow.push(itemTotals[item.id] ?? 0);
  }
  totalRow.push(grandExactTotal);
  totalRow.push(grandPayableTotal);
  rows.push(totalRow);

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 26 },
    { wch: 10 },
    { wch: 10 },
    ...config.feeItems.flatMap(() => [{ wch: 12 }, { wch: 14 }]),
    { wch: 18 },
    { wch: 22 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const safeClass = config.className.replace(/[^\p{L}\p{N}_-]+/gu, '_');
  XLSX.writeFile(workbook, `TienThang_${sheetName}_${safeClass}.xlsx`);
}
