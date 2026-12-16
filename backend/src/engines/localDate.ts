export function localDate(
  instant: Date | string | number,
  timezone = 'Asia/Jakarta',
): string {
  const date = instant instanceof Date ? instant : new Date(instant);
  if (!Number.isFinite(date.getTime())) {
    throw new Error('Instan waktu tidak valid untuk konversi localDate');
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error(`Gagal memformat tanggal lokal untuk zona ${timezone}`);
  }

  return `${year}-${month}-${day}`;
}
