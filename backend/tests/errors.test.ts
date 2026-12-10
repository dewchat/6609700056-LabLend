import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import {
    registerAndLogin,
    setupTestApp,
    type TestContext,
} from './setup';

let h: TestContext;
let memberToken: string;

before(async () => {
    h = await setupTestApp();

    memberToken = await registerAndLogin(
        h.api,
        'Member One',
        'member1@test.local',
        'Member1234!'
    );
});

after(async () => {
    if (h) {
        await h.close();
    }
});

test('malformed JSON returns 400 instead of 500', async () => {
    const response = await h.api('POST', '/api/borrows', {
        token: memberToken,
        raw: '{"equipment_id":',
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, 'Invalid JSON body');
});

test('request body larger than 100 KB returns 413', async () => {
    const response = await h.api('POST', '/api/auth/register', {
        body: {
            name: 'Big Body',
            email: 'big@test.local',
            password: 'Password123!',
            extra: 'x'.repeat(120 * 1024),
        },
    });

    assert.equal(response.status, 413);
});

test('unknown route returns a JSON 404', async () => {
    const response = await h.api('GET', '/api/does-not-exist');

    assert.equal(response.status, 404);
    assert.match(response.type ?? '', /application\/json/);
    assert.equal(response.body.success, false);
});
