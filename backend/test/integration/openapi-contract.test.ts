import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { createApp } from '../../src/app.js';
import { createAiGateway } from '../../src/ai/gateway.js';
import type { DeidentifiedInsightFact } from '../../src/ai/types.js';
import { disconnectPrisma, prisma } from '../../src/db/prisma.js';
import { localDate } from '../../src/engines/localDate.js';

const ORIGIN = 'http://localhost:5173';
const CSRF_HEADERS = {
  Origin: ORIGIN,
  'X-Requested-With': 'mindbalance',
};

interface OpenApiDoc {
  components: {
    schemas: Record<string, unknown>;
    responses: Record<string, { content?: { 'application/json'?: { schema?: unknown } } }>;
  };
  paths: Record<
    string,
    Record<
      string,
      {
        responses: Record<
          string,
          { $ref?: string; content?: { 'application/json'?: { schema?: unknown } } }
        >;
      }
    >
  >;
}

describe('OpenAPI contract validation (F1–F9)', () => {
  const testAiGateway = createAiGateway({
    provider: {
      name: 'contract-test-provider',
      isConfigured: () => true,
      async generateJson(req) {
        const input = req.input as { candidates: DeidentifiedInsightFact[] };
        return req.schema.parse({
          items: input.candidates.map((item) => ({
            id: item.id,
            text: `Tampaknya pola ${item.type} mulai terlihat dari catatanmu belakangan ini.`,
          })),
          solutions: [
            {
              title: 'Mulai langkah terkecil 10 menit',
              action: 'Pilih satu sub-bagian ringan dan kerjakan selama 10 menit tanpa gangguan.',
              reason: 'Membantu menjaga ritme saat pemicu tugas tampak dominan.',
            },
            {
              title: 'Jeda napas terarah',
              action: 'Lakukan napas pelan 4 hitungan masuk dan 6 hitungan keluar sebelum sesi belajar.',
              reason: 'Membantu menurunkan ketegangan sebelum kembali beraktivitas.',
            },
          ],
        });
      },
    },
  });
  const app = createApp({ enableRateLimit: false, insightsAiGateway: testAiGateway });
  const rawYaml = readFileSync(resolve(process.cwd(), 'openapi.yaml'), 'utf8');
  const doc = parse(rawYaml) as OpenApiDoc;

  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);

  for (const [name, schema] of Object.entries(doc.components.schemas)) {
    ajv.addSchema(schema as object, `#/components/schemas/${name}`);
  }

  function assertMatchesContract(
    pathKey: string,
    method: string,
    statusCode: number,
    body: unknown,
  ): void {
    const op = doc.paths[pathKey]?.[method.toLowerCase()];
    expect(op, `Operasi ${method} ${pathKey} harus ada di openapi.yaml`).toBeDefined();
    let respDef = op?.responses[String(statusCode)];
    expect(
      respDef,
      `Respons ${statusCode} untuk ${method} ${pathKey} harus ada di openapi.yaml`,
    ).toBeDefined();

    if (respDef?.$ref) {
      const refName = respDef.$ref.split('/').pop()!;
      respDef = doc.components.responses[refName];
    }

    const schema = respDef?.content?.['application/json']?.schema as object | undefined;
    expect(schema, `Schema JSON ${method} ${pathKey} (${statusCode}) harus ada`).toBeDefined();

    const validate = ajv.compile(schema!);
    const ok = validate(body);
    expect(validate.errors, JSON.stringify(validate.errors)).toBeNull();
    expect(ok).toBe(true);
  }

  const testEmail = `contract-${Date.now()}@f1contract.mindbalance.local`;

  beforeAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f1contract.mindbalance.local' } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@f1contract.mindbalance.local' } },
    });
    await disconnectPrisma();
  });

  it('memvalidasi seluruh respons endpoint F1 terhadap backend/openapi.yaml', async () => {
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    assertMatchesContract('/health', 'GET', 200, healthRes.body);

    const metaRes = await request(app).get('/api/meta');
    expect(metaRes.status).toBe(200);
    assertMatchesContract('/meta', 'GET', 200, metaRes.body);

    const helpGuideRes = await request(app).get('/api/help/guide');
    expect(helpGuideRes.status).toBe(200);
    assertMatchesContract('/help/guide', 'GET', 200, helpGuideRes.body);

    const badRegister = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({});
    expect(badRegister.status).toBe(422);
    assertMatchesContract('/auth/register', 'POST', 422, badRegister.body);

    const regRes = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({ email: testEmail, password: 'PasswordKuat123', isAdultConfirmed: true });
    expect(regRes.status).toBe(201);
    assertMatchesContract('/auth/register', 'POST', 201, regRes.body);

    const dupReg = await request(app)
      .post('/api/auth/register')
      .set(CSRF_HEADERS)
      .send({ email: testEmail, password: 'PasswordKuat123', isAdultConfirmed: true });
    expect(dupReg.status).toBe(409);
    assertMatchesContract('/auth/register', 'POST', 409, dupReg.body);

    const cookie = regRes.headers['set-cookie']!;

    const unauthMe = await request(app).get('/api/me');
    expect(unauthMe.status).toBe(401);
    assertMatchesContract('/me', 'GET', 401, unauthMe.body);

    const meRes = await request(app).get('/api/me').set('Cookie', cookie);
    expect(meRes.status).toBe(200);
    assertMatchesContract('/me', 'GET', 200, meRes.body);

    const mismatchConsent = await request(app)
      .post('/api/me/consent')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ policyVersion: '0.0.1', aiReflectionConsent: false });
    expect(mismatchConsent.status).toBe(409);
    assertMatchesContract('/me/consent', 'POST', 409, mismatchConsent.body);

    const okConsent = await request(app)
      .post('/api/me/consent')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ policyVersion: '1.0.0', aiReflectionConsent: false });
    expect(okConsent.status).toBe(200);
    assertMatchesContract('/me/consent', 'POST', 200, okConsent.body);

    const settingsRes = await request(app)
      .patch('/api/me/settings')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        aiReflectionConsent: true,
        emailReminderEnabled: true,
        emailReminderHour: 19,
      });
    expect(settingsRes.status).toBe(200);
    assertMatchesContract('/me/settings', 'PATCH', 200, settingsRes.body);

    const onboardRes = await request(app)
      .post('/api/me/onboarding/complete')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie);
    expect(onboardRes.status).toBe(200);
    assertMatchesContract('/me/onboarding/complete', 'POST', 200, onboardRes.body);

    // F2 endpoints contract checks
    const emptyLatest = await request(app)
      .get('/api/checkins/latest')
      .set('Cookie', cookie);
    expect(emptyLatest.status).toBe(200);
    assertMatchesContract('/checkins/latest', 'GET', 200, emptyLatest.body);

    const emptyCoping = await request(app)
      .get('/api/coping/suggestions')
      .set('Cookie', cookie);
    expect(emptyCoping.status).toBe(200);
    assertMatchesContract('/coping/suggestions', 'GET', 200, emptyCoping.body);

    const badCopingQuery = await request(app)
      .get('/api/coping/suggestions?recentKeys=INVALID_KEY!')
      .set('Cookie', cookie);
    expect(badCopingQuery.status).toBe(422);
    assertMatchesContract('/coping/suggestions', 'GET', 422, badCopingQuery.body);

    const emptySummary = await request(app).get('/api/day-summary').set('Cookie', cookie);
    expect(emptySummary.status).toBe(200);
    assertMatchesContract('/day-summary', 'GET', 200, emptySummary.body);

    const badSummary = await request(app)
      .get('/api/day-summary?date=2026-02-30')
      .set('Cookie', cookie);
    expect(badSummary.status).toBe(422);
    assertMatchesContract('/day-summary', 'GET', 422, badSummary.body);

    const badCheckin = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({});
    expect(badCheckin.status).toBe(422);
    assertMatchesContract('/checkins', 'POST', 422, badCheckin.body);

    const cid1 = randomUUID();
    const createCheckin1 = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: cid1, mood: 3, energy: 2, stress: 10 });
    expect(createCheckin1.status).toBe(201);
    assertMatchesContract('/checkins', 'POST', 201, createCheckin1.body);

    const checkinId1 = createCheckin1.body.data.id as string;

    const badTriggers = await request(app)
      .put(`/api/checkins/${checkinId1}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ categories: [] });
    expect(badTriggers.status).toBe(422);
    assertMatchesContract('/checkins/{id}/triggers', 'PUT', 422, badTriggers.body);

    const setTriggersRes = await request(app)
      .put(`/api/checkins/${checkinId1}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        categories: ['tugas_tenggat', 'lainnya'],
        otherContext: 'Penyesuaian jadwal praktikum lab minggu ini',
      });
    expect(setTriggersRes.status).toBe(200);
    assertMatchesContract('/checkins/{id}/triggers', 'PUT', 200, setTriggersRes.body);

    const copingRes = await request(app)
      .get('/api/coping/suggestions')
      .set('Cookie', cookie);
    expect(copingRes.status).toBe(200);
    assertMatchesContract('/coping/suggestions', 'GET', 200, copingRes.body);

    const copingRatingRes = await request(app)
      .post('/api/coping/ratings')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({
        suggestionKey: 'napas-4-6',
        moodAfter: 4,
        note: 'Lebih tenang setelah mengatur napas.',
      });
    expect(copingRatingRes.status).toBe(201);
    assertMatchesContract('/coping/ratings', 'POST', 201, copingRatingRes.body);

    const populatedCopingRes = await request(app)
      .get('/api/coping/suggestions')
      .set('Cookie', cookie);
    expect(populatedCopingRes.status).toBe(200);
    expect(populatedCopingRes.body.data.completedTodayKeys).toEqual(['napas-4-6']);
    assertMatchesContract('/coping/suggestions', 'GET', 200, populatedCopingRes.body);

    const badCopingRatingRes = await request(app)
      .post('/api/coping/ratings')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ suggestionKey: 'napas-4-6', moodAfter: 9 });
    expect(badCopingRatingRes.status).toBe(422);
    assertMatchesContract('/coping/ratings', 'POST', 422, badCopingRatingRes.body);

    const copingStatsRes = await request(app)
      .get('/api/coping/stats?days=30')
      .set('Cookie', cookie);
    expect(copingStatsRes.status).toBe(200);
    assertMatchesContract('/coping/stats', 'GET', 200, copingStatsRes.body);

    const notFoundTriggers = await request(app)
      .put(`/api/checkins/${randomUUID()}/triggers`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ categories: ['keuangan'] });
    expect(notFoundTriggers.status).toBe(404);
    assertMatchesContract('/checkins/{id}/triggers', 'PUT', 404, notFoundTriggers.body);

    const replayCheckin1 = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: cid1, mood: 3, energy: 2, stress: 10 });
    expect(replayCheckin1.status).toBe(200);
    assertMatchesContract('/checkins', 'POST', 200, replayCheckin1.body);

    const limitCheckin = await request(app)
      .post('/api/checkins')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ clientId: randomUUID(), mood: 2, energy: 1, stress: 9 });
    expect(limitCheckin.status).toBe(409);
    assertMatchesContract('/checkins', 'POST', 409, limitCheckin.body);

    const latestAfter = await request(app)
      .get('/api/checkins/latest')
      .set('Cookie', cookie);
    expect(latestAfter.status).toBe(200);
    assertMatchesContract('/checkins/latest', 'GET', 200, latestAfter.body);

    const listRes = await request(app).get('/api/checkins').set('Cookie', cookie);
    expect(listRes.status).toBe(200);
    assertMatchesContract('/checkins', 'GET', 200, listRes.body);

    const badListRes = await request(app)
      .get('/api/checkins?from=2026-12-10&to=2026-12-01')
      .set('Cookie', cookie);
    expect(badListRes.status).toBe(422);
    assertMatchesContract('/checkins', 'GET', 422, badListRes.body);

    const exportRes = await request(app).get('/api/me/export').set('Cookie', cookie);
    expect(exportRes.status).toBe(200);
    assertMatchesContract('/me/export', 'GET', 200, JSON.parse(exportRes.text));

    const todayStr = localDate(new Date(), 'Asia/Jakarta');
    const badReflection = await request(app)
      .put('/api/reflections/2026-02-30')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ hard: 'uji' });
    expect(badReflection.status).toBe(422);
    assertMatchesContract('/reflections/{date}', 'PUT', 422, badReflection.body);

    const putReflection = await request(app)
      .put(`/api/reflections/${todayStr}`)
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ hard: 'Tugas padat', good: 'Sempat jalan sebentar' });
    expect(putReflection.status).toBe(200);
    assertMatchesContract('/reflections/{date}', 'PUT', 200, putReflection.body);

    const filledSummary = await request(app)
      .get(`/api/day-summary?date=${todayStr}`)
      .set('Cookie', cookie);
    expect(filledSummary.status).toBe(200);
    assertMatchesContract('/day-summary', 'GET', 200, filledSummary.body);

    const who5Res = await request(app).get('/api/assessments/who5').set('Cookie', cookie);
    expect(who5Res.status).toBe(200);
    assertMatchesContract('/assessments/who5', 'GET', 200, who5Res.body);
    const instrumentVersion = who5Res.body.data.instrumentVersion as string;

    const emptyAssessments = await request(app).get('/api/assessments').set('Cookie', cookie);
    expect(emptyAssessments.status).toBe(200);
    assertMatchesContract('/assessments', 'GET', 200, emptyAssessments.body);

    const badAssessment = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ kind: 'baseline', instrumentVersion, answers: [1, 2] });
    expect(badAssessment.status).toBe(422);
    assertMatchesContract('/assessments', 'POST', 422, badAssessment.body);

    const baselineRes = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ kind: 'baseline', instrumentVersion, answers: [3, 3, 2, 2, 2] });
    expect(baselineRes.status).toBe(201);
    assertMatchesContract('/assessments', 'POST', 201, baselineRes.body);

    const dupBaselineRes = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ kind: 'baseline', instrumentVersion, answers: [4, 4, 4, 4, 4] });
    expect(dupBaselineRes.status).toBe(409);
    assertMatchesContract('/assessments', 'POST', 409, dupBaselineRes.body);

    const followupRes = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ kind: 'followup', instrumentVersion, answers: [4, 4, 4, 3, 4] });
    expect(followupRes.status).toBe(201);
    assertMatchesContract('/assessments', 'POST', 201, followupRes.body);

    const filledAssessments = await request(app).get('/api/assessments').set('Cookie', cookie);
    expect(filledAssessments.status).toBe(200);
    assertMatchesContract('/assessments', 'GET', 200, filledAssessments.body);

    const badPrompt = await request(app)
      .post('/api/assessments/followup-prompt')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ action: 'unknown' });
    expect(badPrompt.status).toBe(422);
    assertMatchesContract('/assessments/followup-prompt', 'POST', 422, badPrompt.body);

    const badAssessmentKind = await request(app)
      .post('/api/assessments')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ kind: 'invalid', instrumentVersion, answers: [4, 4, 4, 4, 4] });
    expect(badAssessmentKind.status).toBe(422);
    expect(badAssessmentKind.body.error.details[0]?.issue).toContain('baseline atau followup');
    assertMatchesContract('/assessments', 'POST', 422, badAssessmentKind.body);

    const skipPrompt = await request(app)
      .post('/api/assessments/followup-prompt')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ action: 'skip' });
    expect(skipPrompt.status).toBe(200);
    assertMatchesContract('/assessments/followup-prompt', 'POST', 200, skipPrompt.body);

    const trendsRes = await request(app)
      .get('/api/trends?range=week')
      .set('Cookie', cookie);
    expect(trendsRes.status).toBe(200);
    assertMatchesContract('/trends', 'GET', 200, trendsRes.body);

    const badTrendsRes = await request(app)
      .get('/api/trends?range=invalid')
      .set('Cookie', cookie);
    expect(badTrendsRes.status).toBe(422);
    expect(badTrendsRes.body.error.details[0]?.issue).toContain('week atau month');
    assertMatchesContract('/trends', 'GET', 422, badTrendsRes.body);

    const insightsInsufficientRes = await request(app)
      .get('/api/insights')
      .set('Cookie', cookie);
    expect(insightsInsufficientRes.status).toBe(200);
    assertMatchesContract('/insights', 'GET', 200, insightsInsufficientRes.body);

    const userId = regRes.body.data.user.id as string;
    const todayWib = localDate(new Date(), 'Asia/Jakarta');
    const [cy, cm, cd] = todayWib.split('-').map(Number);
    const pastDates = [1, 2, 3, 4].map((offset) => {
      const dt = new Date(Date.UTC(cy ?? 2026, (cm ?? 1) - 1, (cd ?? 1) - offset));
      return new Date(`${dt.toISOString().slice(0, 10)}T00:00:00.000Z`);
    });
    for (const [idx, dt] of pastDates.entries()) {
      await prisma.checkin.create({
        data: {
          userId,
          clientId: randomUUID(),
          localDate: dt,
          seq: 1,
          mood: 2,
          energy: 2,
          stress: idx < 2 ? 2 : 8,
          triggers: { create: [{ category: 'tugas_tenggat' }] },
        },
      });
    }

    const insightsReadyRes = await request(app)
      .get('/api/insights')
      .set('Cookie', cookie);
    expect(insightsReadyRes.status).toBe(200);
    expect(insightsReadyRes.body.data.status).toBe('ready');
    assertMatchesContract('/insights', 'GET', 200, insightsReadyRes.body);

    const firstInsightId = insightsReadyRes.body.data.items[0].id as string;
    const explainRes = await request(app)
      .get(`/api/insights/${firstInsightId}/explanation`)
      .set('Cookie', cookie);
    expect(explainRes.status).toBe(200);
    assertMatchesContract('/insights/{id}/explanation', 'GET', 200, explainRes.body);

    const missingExplainRes = await request(app)
      .get(`/api/insights/${randomUUID()}/explanation`)
      .set('Cookie', cookie);
    expect(missingExplainRes.status).toBe(404);
    assertMatchesContract('/insights/{id}/explanation', 'GET', 404, missingExplainRes.body);

    const exportAfterReflection = await request(app)
      .get('/api/me/export')
      .set('Cookie', cookie);
    expect(exportAfterReflection.status).toBe(200);
    assertMatchesContract(
      '/me/export',
      'GET',
      200,
      JSON.parse(exportAfterReflection.text),
    );

    const badDelete = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ password: 'SalahPassword' });
    expect(badDelete.status).toBe(403);
    assertMatchesContract('/me', 'DELETE', 403, badDelete.body);

    const delRes = await request(app)
      .delete('/api/me')
      .set(CSRF_HEADERS)
      .set('Cookie', cookie)
      .send({ password: 'PasswordKuat123' });
    expect(delRes.status).toBe(204);
  });
});
