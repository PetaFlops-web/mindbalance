import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, prisma } from '../../src/db/prisma.js';
import {
  DEMO_USER_EMAIL,
  DEMO_USER_PASSWORD,
  SHOWCASE_USER_EMAIL,
  SHOWCASE_USER_PASSWORD,
  seedDemoData,
} from '../../src/scripts/seedDemo.js';

const CSRF_HEADERS = {
  Origin: 'http://localhost:5173',
  'X-Requested-With': 'mindbalance',
};

describe('F13 Integration: seedDemo idempotency & demo account walkthrough', () => {
  const app = createApp({ enableRateLimit: false });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('menanamkan data demo 14 hari secara idempoten dan siap dipakai login oleh juri', async () => {
    const first = await seedDemoData();
    const second = await seedDemoData();

    expect(second.email).toBe(DEMO_USER_EMAIL);
    expect(second.checkinsCount).toBe(14);
    expect(second.insightsCount).toBeGreaterThanOrEqual(1);
    expect(second.solutionsCount).toBe(3);
    expect(first.checkinsCount).toBe(second.checkinsCount);

    expect(await prisma.user.count({ where: { email: DEMO_USER_EMAIL } })).toBe(1);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: DEMO_USER_EMAIL, password: DEMO_USER_PASSWORD });
    expect(loginRes.status).toBe(200);
    const cookie = loginRes.headers['set-cookie'] as unknown as string[];

    const meRes = await request(app).get('/api/me').set('Cookie', cookie);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.isSample).toBe(true);
    expect(meRes.body.data.baselineDone).toBe(true);

    const trendsRes = await request(app).get('/api/trends?range=week').set('Cookie', cookie);
    expect(trendsRes.status).toBe(200);
    expect(trendsRes.body.data.weeklyComparison.direction).toBe('higher');

    const insightsRes = await request(app).get('/api/insights').set('Cookie', cookie);
    expect(insightsRes.status).toBe(200);
    expect(insightsRes.body.data.status).toBe('ready');
    expect(insightsRes.body.data.solutions).toHaveLength(3);

    // Verifikasi akun showcase farrel_ady_rangga@mhs.teknokrat.ac.id (minggu 1 stres tinggi -> minggu 2 membaik, WHO-5 naik)
    expect(await prisma.user.count({ where: { email: SHOWCASE_USER_EMAIL } })).toBe(1);
    const farrelLogin = await request(app)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: SHOWCASE_USER_EMAIL, password: SHOWCASE_USER_PASSWORD });
    expect(farrelLogin.status).toBe(200);
    const farrelCookie = farrelLogin.headers['set-cookie'] as unknown as string[];

    const farrelTrends = await request(app)
      .get('/api/trends?range=week')
      .set('Cookie', farrelCookie);
    expect(farrelTrends.status).toBe(200);
    expect(farrelTrends.body.data.weeklyComparison.direction).toBe('lower');
    expect(farrelTrends.body.data.weeklyComparison.currentWeek.avgStress).toBeLessThan(
      farrelTrends.body.data.weeklyComparison.previousWeek.avgStress,
    );

    const farrelAssessments = await request(app)
      .get('/api/assessments')
      .set('Cookie', farrelCookie);
    expect(farrelAssessments.status).toBe(200);
    expect(farrelAssessments.body.data.baseline.scorePct).toBe(28);
    expect(farrelAssessments.body.data.followups).toHaveLength(2);
    expect(farrelAssessments.body.data.comparison.deltaPct).toBe(48);

    const farrelSummary = await request(app)
      .get('/api/day-summary')
      .set('Cookie', farrelCookie);
    expect(farrelSummary.status).toBe(200);
    expect(farrelSummary.body.data.checkin).not.toBeNull();
    expect(farrelSummary.body.data.copingActivities.length).toBeGreaterThanOrEqual(1);
    expect(farrelSummary.body.data.reflection).not.toBeNull();

    const farrelInsights = await request(app).get('/api/insights').set('Cookie', farrelCookie);
    expect(farrelInsights.status).toBe(200);
    expect(farrelInsights.body.data.status).toBe('ready');
    expect(farrelInsights.body.data.items.length).toBeGreaterThanOrEqual(1);
    expect(farrelInsights.body.data.solutions).toHaveLength(3);
  });
});
