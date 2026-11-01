/** Accepts 09XXXXXXXX, 9XXXXXXXX, +2189XXXXXXXX or 002189XXXXXXXX (Arabic digits too). Returns 09XXXXXXXX. */
export function toLocalPhone(value: string): string | null {
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  let d = value.replace(/[٠-٩]/g, (c) => String(arabic.indexOf(c))).replace(/\D/g, '');
  if (d.startsWith('00218')) d = d.slice(2);
  if (d.startsWith('218')) d = d.slice(3);
  else if (d.startsWith('0')) d = d.slice(1);
  return /^9\d{8}$/.test(d) ? `0${d}` : null;
}

/** Stored phones use the international form 2189XXXXXXXX; show them locally. */
export function displayPhone(stored: string): string {
  return stored.startsWith('218') ? `0${stored.slice(3)}` : stored;
}
