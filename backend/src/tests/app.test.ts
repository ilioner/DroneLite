import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('public training catalog API', () => {
  it('returns health and readiness status', async () => {
    const [health, ready] = await Promise.all([
      request(app).get('/health'),
      request(app).get('/ready'),
    ]);

    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');
    expect(ready.status).toBe(200);
    expect(ready.body.status).toBe('ready');
  });

  it('returns the dashboard and experiments catalog directly without authentication', async () => {
    const [dashboardRes, experimentsRes] = await Promise.all([
      request(app).get('/api/dashboard'),
      request(app).get('/api/experiments'),
    ]);

    expect(dashboardRes.status).toBe(200);
    expect(dashboardRes.body.success).toBe(true);
    expect(dashboardRes.body.data.modules.map((item: { key: string }) => item.key)).toEqual([
      'structure',
      'circuit',
      'assembly',
      'fault',
      'flight',
    ]);

    expect(experimentsRes.status).toBe(200);
    expect(experimentsRes.body.success).toBe(true);
    expect(experimentsRes.body.data).toHaveLength(5);
  });

  it('returns the standardized structure learning course', async () => {
    const response = await request(app).get('/api/modules/structure');

    expect(response.status).toBe(200);
    expect(response.body.data.content).toMatchObject({
      version: '2026.07.3',
      profile: { aircraftType: 'quad-x', referencePlatform: 'px4', passScore: 80 },
    });
    expect(response.body.data.content.stages).toHaveLength(6);
    expect(response.body.data.content.systems).toHaveLength(7);
    expect(response.body.data.content.components.length).toBeGreaterThanOrEqual(12);
    expect(response.body.data.content.assessment.length).toBeGreaterThanOrEqual(6);
  });

  it('returns the normalized assembly course with station-level motor targets', async () => {
    const response = await request(app).get('/api/modules/assembly');

    expect(response.status).toBe(200);
    expect(response.body.data.content).toMatchObject({ version: '2026.07.2' });
    expect(response.body.data.content.parts).toHaveLength(8);
    expect(response.body.data.content.steps).toHaveLength(8);
    expect(
      response.body.data.content.steps.find((step: { id: string }) => step.id === 'motors')
    ).toMatchObject({
      partId: 'motor-set',
      slot: '四个机臂端点',
    });
  });

  it('returns the staged circuit wiring course with separated ESC grounds', async () => {
    const response = await request(app).get('/api/modules/circuit');

    expect(response.status).toBe(200);
    expect(response.body.data.content).toMatchObject({
      version: '2026.07.1',
      profile: {
        id: 'generic-quad-x-px4-wiring',
        aircraftType: 'quad-x',
        referencePlatform: 'px4',
      },
    });
    expect(response.body.data.content.stages).toHaveLength(3);
    expect(response.body.data.content.groups).toHaveLength(4);
    expect(response.body.data.content.connections).toHaveLength(31);
    expect(response.body.data.content.checklists).toHaveLength(7);
    expect(response.body.data.content.stages.at(-1)).toMatchObject({
      id: 'final-inspection',
      connectionIds: ['battery-positive', 'battery-ground'],
    });

    const esc1 = response.body.data.content.components.find(
      (component: { id: string }) => component.id === 'esc1'
    );
    expect(esc1.ports.map((port: { id: string }) => port.id)).toEqual(
      expect.arrayContaining(['esc1-power-gnd', 'esc1-signal-gnd'])
    );
  });

  it('returns the versioned fault course library with gold power-module case', async () => {
    const response = await request(app).get('/api/modules/fault');

    expect(response.status).toBe(200);
    expect(response.body.data.content).toMatchObject({
      version: '2026.07.1',
      profile: {
        id: 'generic-quad-x-fault-lab',
        aircraftType: 'quad-x',
        referencePlatform: 'px4',
        passScore: 80,
      },
    });
    expect(response.body.data.content.scenarios).toHaveLength(10);
    expect(response.body.data.content.instruments.map((item: { id: string }) => item.id)).toEqual(
      expect.arrayContaining(['dmm-vdc', 'dmm-cont', 'usb-host', 'prearm-view'])
    );

    const domains = new Set(
      response.body.data.content.scenarios.map((scenario: { domain: string }) => scenario.domain)
    );
    expect([...domains].sort()).toEqual(['assembly', 'comms', 'power', 'propulsion', 'sensor']);

    const gold = response.body.data.content.scenarios.find(
      (scenario: { id: string }) => scenario.id === 'power-module-5v-loss'
    );
    expect(gold).toMatchObject({
      domain: 'power',
      correctCauseIds: ['power-module'],
      correctRemedyIds: ['replace-power-module'],
    });
    expect(gold.referenceMeasurements['probe.power-module.5v-out']).toContain('0.0 V');
    expect(gold.visibleProbeIds).toEqual(
      expect.arrayContaining([
        'probe.battery.main',
        'probe.power-module.input',
        'probe.power-module.5v-out',
        'probe.esc1.vbat',
        'probe.fc.usb',
      ])
    );
    expect(response.body.data.metrics).toEqual(
      expect.arrayContaining([{ label: '案例数量', value: 10 }])
    );
  });

  it('returns the versioned basic flight training configuration', async () => {
    const response = await request(app).get('/api/modules/flight');

    expect(response.status).toBe(200);
    expect(response.body.data.content).toMatchObject({
      version: '2026.07.1',
      profile: { id: 'basic-quad-x-hover', recommendedMode: 'altitude-hold' },
      training: { targetAltitude: 2, targetYawDegrees: 90 },
    });
  });

  it('returns 404 for unknown modules and removed auth/user endpoints', async () => {
    const [unknownModule, removedAuth, removedTeacher] = await Promise.all([
      request(app).get('/api/modules/unknown'),
      request(app).post('/api/auth/login').send({ email: 'a@b.com', password: 'pw' }),
      request(app).get('/api/teacher/classes'),
    ]);

    for (const response of [unknownModule, removedAuth, removedTeacher]) {
      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({
        success: false,
        error: 'NOT_FOUND',
      });
    }
  });

  it('returns a normalized bad-request envelope for malformed JSON', async () => {
    const response = await request(app)
      .post('/api/dashboard')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      error: 'BAD_REQUEST',
    });
  });
});
