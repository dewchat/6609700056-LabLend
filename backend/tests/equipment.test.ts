import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import {
    login,
    registerAndLogin,
    setupTestApp,
    type TestContext,
} from './setup';

let h: TestContext;
let memberToken: string;
let adminToken: string;

before(async () => {
    h = await setupTestApp();

    memberToken = await registerAndLogin(
        h.api,
        'Member One',
        'member1@test.local',
        'Member1234!'
    );

    await registerAndLogin(
        h.api,
        'LabLend Admin',
        'admin@test.local',
        'Admin1234!'
    );

    await h.pool.query(
        "UPDATE users SET role = 'admin' WHERE email = 'admin@test.local'"
    );

    adminToken = await login(h.api, 'admin@test.local', 'Admin1234!');
});

after(async () => {
    if (h) {
        await h.close();
    }
});

test('case 3: protected endpoints return 401 without a valid token', async () => {
    const noToken = await h.api('GET', '/api/equipment');
    assert.equal(noToken.status, 401);

    const badToken = await h.api('GET', '/api/equipment', {
        token: 'not-a-real-token',
    });
    assert.equal(badToken.status, 401);
});

test('GET /equipment lists all items for a logged-in user', async () => {
    const response = await h.api('GET', '/api/equipment', {
        token: memberToken,
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.length, 7);
});

test('GET /equipment filters by category and availability', async () => {
    const computers = await h.api('GET', '/api/equipment?category=Computer', {
        token: memberToken,
    });
    assert.equal(computers.status, 200);
    assert.equal(computers.body.data.length, 2);

    const available = await h.api('GET', '/api/equipment?available=true', {
        token: memberToken,
    });
    assert.equal(available.status, 200);
    assert.equal(available.body.data.length, 6);

    const unavailable = await h.api('GET', '/api/equipment?available=false', {
        token: memberToken,
    });
    assert.equal(unavailable.status, 200);
    assert.equal(unavailable.body.data.length, 1);
    assert.equal(unavailable.body.data[0].available_qty, 0);

    const combined = await h.api(
        'GET',
        '/api/equipment?category=Computer&available=true',
        { token: memberToken }
    );
    assert.equal(combined.status, 200);
    assert.equal(combined.body.data.length, 2);
});

test('GET /equipment rejects invalid query values with 400', async () => {
    const badAvailable = await h.api(
        'GET',
        '/api/equipment?available=abc',
        { token: memberToken }
    );
    assert.equal(badAvailable.status, 400);

    const emptyCategory = await h.api('GET', '/api/equipment?category=', {
        token: memberToken,
    });
    assert.equal(emptyCategory.status, 400);

    const repeatedCategory = await h.api(
        'GET',
        '/api/equipment?category=Computer&category=Tool',
        { token: memberToken }
    );
    assert.equal(repeatedCategory.status, 400);

    const longCategory = await h.api(
        'GET',
        `/api/equipment?category=${'a'.repeat(101)}`,
        { token: memberToken }
    );
    assert.equal(longCategory.status, 400);
});

test('case 4: member cannot add equipment, admin can', async () => {
    const noToken = await h.api('POST', '/api/equipment', {
        body: { name: 'Raspberry Pi', category: 'Board', total_qty: 2 },
    });
    assert.equal(noToken.status, 401);

    const asMember = await h.api('POST', '/api/equipment', {
        token: memberToken,
        body: { name: 'Raspberry Pi', category: 'Board', total_qty: 2 },
    });
    assert.equal(asMember.status, 403);

    const asAdmin = await h.api('POST', '/api/equipment', {
        token: adminToken,
        body: { name: 'Raspberry Pi', category: 'Board', total_qty: 2 },
    });
    assert.equal(asAdmin.status, 201);
    assert.equal(asAdmin.body.data.total_qty, 2);
    assert.equal(asAdmin.body.data.available_qty, 2);
});

test('POST /equipment validates the body before checking the role', async () => {
    const response = await h.api('POST', '/api/equipment', {
        token: memberToken,
        body: { name: '', category: '', total_qty: -1 },
    });

    assert.equal(response.status, 400);
});

test('POST /equipment validates lengths and numeric ranges', async () => {
    const negative = await h.api('POST', '/api/equipment', {
        token: adminToken,
        body: { name: 'Bad', category: 'Tool', total_qty: -1 },
    });
    assert.equal(negative.status, 400);

    const fractional = await h.api('POST', '/api/equipment', {
        token: adminToken,
        body: { name: 'Bad', category: 'Tool', total_qty: 1.5 },
    });
    assert.equal(fractional.status, 400);

    const tooLarge = await h.api('POST', '/api/equipment', {
        token: adminToken,
        body: { name: 'Bad', category: 'Tool', total_qty: 2_147_483_648 },
    });
    assert.equal(tooLarge.status, 400);

    const longName = await h.api('POST', '/api/equipment', {
        token: adminToken,
        body: {
            name: 'n'.repeat(151),
            category: 'Tool',
            total_qty: 1,
        },
    });
    assert.equal(longName.status, 400);

    const longCategory = await h.api('POST', '/api/equipment', {
        token: adminToken,
        body: {
            name: 'Valid',
            category: 'c'.repeat(101),
            total_qty: 1,
        },
    });
    assert.equal(longCategory.status, 400);
});
