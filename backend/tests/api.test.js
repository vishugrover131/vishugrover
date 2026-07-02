require('./setup');
const request = require('supertest');
const createApp = require('../app');

const app = createApp();

async function signup(overrides = {}) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Test User',
      email: `user${Date.now()}${Math.random()}@example.com`,
      password: 'password123',
      dateOfBirth: '1995-01-01',
      gender: 'man',
      interestedIn: ['woman'],
      ...overrides,
    });
  return res;
}

describe('Auth', () => {
  test('registers and logs in a user', async () => {
    const email = `alice${Date.now()}@example.com`;
    const registerRes = await signup({ email, gender: 'woman', interestedIn: ['man'] });
    expect(registerRes.status).toBe(201);
    expect(registerRes.body.token).toBeDefined();

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'password123' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeDefined();
  });

  test('rejects duplicate email', async () => {
    const email = `dup${Date.now()}@example.com`;
    await signup({ email });
    const res = await signup({ email });
    expect(res.status).toBe(409);
  });

  test('rejects under-18 signup', async () => {
    const res = await signup({ dateOfBirth: '2015-01-01' });
    expect(res.status).toBe(400);
  });
});

describe('Location & availability & discovery', () => {
  test('a nearby available user shows up in discovery, respects distance and preferences', async () => {
    const meRes = await signup({ gender: 'man', interestedIn: ['woman'] });
    const meToken = meRes.body.token;

    const nearRes = await signup({ gender: 'woman', interestedIn: ['man'] });
    const nearToken = nearRes.body.token;

    const farRes = await signup({ gender: 'woman', interestedIn: ['man'] });
    const farToken = farRes.body.token;

    // Set my location: San Francisco
    await request(app)
      .patch('/api/users/me/location')
      .set('Authorization', `Bearer ${meToken}`)
      .send({ latitude: 37.7749, longitude: -122.4194, city: 'San Francisco' });

    // Near user: ~1km away
    await request(app)
      .patch('/api/users/me/location')
      .set('Authorization', `Bearer ${nearToken}`)
      .send({ latitude: 37.784, longitude: -122.4194, city: 'San Francisco' });

    // Far user: New York
    await request(app)
      .patch('/api/users/me/location')
      .set('Authorization', `Bearer ${farToken}`)
      .send({ latitude: 40.7128, longitude: -74.006, city: 'New York' });

    // Both nearby and far users mark themselves available
    await request(app)
      .patch('/api/users/me/availability')
      .set('Authorization', `Bearer ${nearToken}`)
      .send({ isAvailableNow: true });
    await request(app)
      .patch('/api/users/me/availability')
      .set('Authorization', `Bearer ${farToken}`)
      .send({ isAvailableNow: true });

    const discovery = await request(app)
      .get('/api/users/nearby?radius=5000')
      .set('Authorization', `Bearer ${meToken}`);

    expect(discovery.status).toBe(200);
    expect(discovery.body.people.length).toBe(1);
    expect(discovery.body.people[0].city).toBe('San Francisco');
    expect(discovery.body.people[0].distanceMeters).toBeLessThan(5000);
  });

  test('rejects going available without a location set', async () => {
    const res = await signup();
    const token = res.body.token;
    const avail = await request(app)
      .patch('/api/users/me/availability')
      .set('Authorization', `Bearer ${token}`)
      .send({ isAvailableNow: true });
    expect(avail.status).toBe(400);
  });
});

describe('Likes, matches, and messaging', () => {
  test('mutual likes create a match and messages flow between matched users', async () => {
    const aRes = await signup({ gender: 'man', interestedIn: ['woman'] });
    const bRes = await signup({ gender: 'woman', interestedIn: ['man'] });
    const aToken = aRes.body.token;
    const bToken = bRes.body.token;
    const aId = aRes.body.user.id;
    const bId = bRes.body.user.id;

    const like1 = await request(app)
      .post(`/api/matches/like/${bId}`)
      .set('Authorization', `Bearer ${aToken}`);
    expect(like1.status).toBe(200);
    expect(like1.body.matched).toBe(false);

    const like2 = await request(app)
      .post(`/api/matches/like/${aId}`)
      .set('Authorization', `Bearer ${bToken}`);
    expect(like2.status).toBe(200);
    expect(like2.body.matched).toBe(true);
    const matchId = like2.body.matchId;

    const matchesForA = await request(app)
      .get('/api/matches')
      .set('Authorization', `Bearer ${aToken}`);
    expect(matchesForA.body.matches.length).toBe(1);

    const send = await request(app)
      .post(`/api/messages/${matchId}`)
      .set('Authorization', `Bearer ${aToken}`)
      .send({ text: 'Hey, want to grab coffee nearby?' });
    expect(send.status).toBe(201);

    const list = await request(app)
      .get(`/api/messages/${matchId}`)
      .set('Authorization', `Bearer ${bToken}`);
    expect(list.status).toBe(200);
    expect(list.body.messages.length).toBe(1);
    expect(list.body.messages[0].text).toContain('coffee');
  });

  test('non-participant cannot read match messages', async () => {
    const aRes = await signup();
    const bRes = await signup();
    const outsiderRes = await signup();

    const like1 = await request(app)
      .post(`/api/matches/like/${bRes.body.user.id}`)
      .set('Authorization', `Bearer ${aRes.body.token}`);
    const like2 = await request(app)
      .post(`/api/matches/like/${aRes.body.user.id}`)
      .set('Authorization', `Bearer ${bRes.body.token}`);
    const matchId = like2.body.matchId;

    const res = await request(app)
      .get(`/api/messages/${matchId}`)
      .set('Authorization', `Bearer ${outsiderRes.body.token}`);
    expect(res.status).toBe(403);
  });
});
