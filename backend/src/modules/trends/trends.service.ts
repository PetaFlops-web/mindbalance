import { loadTriggersCatalog } from '../../config/triggers.js';
import { localDate } from '../../engines/localDate.js';
import {
  buildTrendSeries,
  resolveTrendWindow,
  shiftIsoDate,
} from '../../engines/trends.js';
import { AppError } from '../../lib/httpResponse.js';
import { findCheckinMetricsByUserAndDateRange } from './trends.repository.js';
import type { TrendsQuery } from './trends.schema.js';
import type { TrendSeriesOutput } from './trends.types.js';

/**
 * Menghitung grafik tren mingguan (7 hari) atau bulanan (30 hari) serta
 * perbandingan stres mingguan (`weeklyComparison`) milik pengguna aktif.
 */
export async function getUserTrends(
  userId: string,
  timezone: string,
  query: TrendsQuery,
): Promise<TrendSeriesOutput> {
  const todayLocalDate = localDate(new Date(), timezone);
  const endDate = query.end ?? todayLocalDate;

  if (endDate > todayLocalDate) {
    throw new AppError(
      422,
      'VALIDATION_ERROR',
      'Tanggal akhir tren tidak boleh berada di masa depan.',
      [{ path: 'end', issue: 'Tanggal melebihi hari ini.' }],
    );
  }

  const window = resolveTrendWindow(endDate, query.range);
  const weeklyStartDate = shiftIsoDate(endDate, -13);
  const fetchStartDate =
    weeklyStartDate < window.startDate ? weeklyStartDate : window.startDate;

  const rows = await findCheckinMetricsByUserAndDateRange(
    userId,
    fetchStartDate,
    window.endDate,
  );

  const triggerLabels = Object.fromEntries(
    loadTriggersCatalog().map((item) => [item.code, item.label]),
  );

  return buildTrendSeries({
    rows,
    endDate: window.endDate,
    range: window.range,
    triggerLabels,
  });
}
