export function normalizePhone(value: string): string | null {
  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
  let digits = value.replace(/[٠-٩]/g, (digit) => String(arabicDigits.indexOf(digit))).replace(/[^\d]/g, "");
  if (digits.startsWith("00218")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `218${digits.slice(1)}`;
  if (/^9\d{8}$/.test(digits)) digits = `218${digits}`;
  return /^2189\d{8}$/.test(digits) ? digits : null;
}