import { describe, expect, it } from 'vitest';
import { calculateStudentFee, parseAbsenceDeduction } from './feeCalculator';
import { ClassFeeConfig, StudentFeeRow } from './types';

describe('preschool feeCalculator', () => {
  const config: ClassFeeConfig = {
    className: 'Lớp Chồi 1',
    month: 10,
    year: 2026,
    totalClassDays: 22,
    roundStep: 1000,
    feeItems: [
      {
        id: 'meal',
        name: 'Tiền ăn',
        amount: 25000,
        billingMode: 'per_day',
        absenceDeductionRule: '100%',
      },
      {
        id: 'milk',
        name: 'Tiền sữa',
        amount: 15000,
        billingMode: 'per_day',
        absenceDeductionRule: '10000', // không có % -> trừ trực tiếp 10.000đ/ngày nghỉ
      },
      {
        id: 'care',
        name: 'Bán trú',
        amount: 220000,
        billingMode: 'monthly',
        absenceDeductionRule: '0%',
      },
    ],
  };

  it('nhận diện đúng 2 cách nhập mức trừ (% và số tiền trực tiếp)', () => {
    expect(parseAbsenceDeduction('50%')).toEqual({ mode: 'percent', value: 0.5 });
    expect(parseAbsenceDeduction('20000')).toEqual({ mode: 'fixed_amount', value: 20000 });
    expect(parseAbsenceDeduction('25.000')).toEqual({ mode: 'fixed_amount', value: 25000 });
  });

  it('tính đúng khi học sinh đi học đủ và tham gia tất cả khoản', () => {
    const row: StudentFeeRow = {
      id: 's1',
      studentName: 'Nguyễn An',
      attendedDays: 22,
      participations: { meal: true, milk: true, care: true },
    };
    const res = calculateStudentFee(config, row);
    expect(res.absentDays).toBe(0);
    expect(res.itemAmounts.meal).toBe(550000);
    expect(res.itemAmounts.milk).toBe(330000);
    expect(res.itemAmounts.care).toBe(220000);
    expect(res.exactTotal).toBe(1100000);
  });

  it('trừ đúng theo % và theo số tiền trực tiếp khi nghỉ học', () => {
    const row: StudentFeeRow = {
      id: 's2',
      studentName: 'Trần Bình',
      attendedDays: 20, // nghỉ 2 ngày
      participations: { meal: true, milk: true, care: false },
    };
    const res = calculateStudentFee(config, row);
    expect(res.absentDays).toBe(2);
    expect(res.itemAmounts.meal).toBe(500000); // trừ 100% của 2*25000
    expect(res.itemAmounts.milk).toBe(310000); // 330000 - 2*10000
    expect(res.itemAmounts.care).toBe(0);
    expect(res.exactTotal).toBe(810000);
  });
});
