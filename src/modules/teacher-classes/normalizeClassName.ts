/** Chuẩn hoá tên lớp: viết liền, không dấu, không cách, in hoa chữ cái đầu mỗi từ.
 *  Từ có chữ số thì in hoa toàn bộ chữ cái (VD "12a1" -> "12A1").
 *  Giữ đồng bộ với supabase/functions/_shared/class-name.ts */
export function normalizeClassName(input: string): string {
  const noAccent = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
  return noAccent
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) =>
      /\d/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
    )
    .join('');
}
