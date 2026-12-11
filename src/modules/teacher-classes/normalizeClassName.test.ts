import { describe, expect, it } from 'vitest';
import { normalizeClassName } from './normalizeClassName';

describe('normalizeClassName', () => {
  it('bỏ dấu, viết liền, in hoa chữ cái đầu', () => {
    expect(normalizeClassName('Lớp chồi 1')).toBe('LopChoi1');
    expect(normalizeClassName('mầm non A2')).toBe('MamNonA2');
    expect(normalizeClassName('  Đặng   lá-3 ')).toBe('DangLa3');
  });

  it('từ có chữ số thì in hoa toàn bộ chữ cái', () => {
    expect(normalizeClassName('lớp 12a1')).toBe('Lop12A1');
  });

  it('trả rỗng khi không có ký tự hợp lệ', () => {
    expect(normalizeClassName('  --  ')).toBe('');
  });
});
