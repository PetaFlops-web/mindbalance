import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, prisma } from '../../src/db/prisma.js';
import {
  DEMO_USER_EMAIL,
  DEMO_USER_PASSWORD,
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
  });
});
