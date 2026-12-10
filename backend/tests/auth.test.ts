import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import {
    registerAndLogin,
    setupTestApp,
    type TestContext,
} from './setup';

let h: TestContext;

before(async () => {
    h = await setupTestApp();

    // Used by the duplicate-email and login tests.
    await registerAndLogin(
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

test('case 11: duplicate email returns 409', async () => {
    const response = await h.api('POST', '/api/auth/register', {
        body: {
            name: 'Member One Again',
            email: 'member1@test.local',
            password: 'Member1234!',
        },
    });

    assert.equal(response.status, 409);
});

test('case 13: register with role admin still creates a member', async () => {
    const response = await h.api('POST', '/api/auth/register', {
        body: {
            name: 'Mallory',
            email: 'mallory@test.local',
            password: 'Mallory1234!',
            role: 'admin',
        },
    });

    assert.equal(response.status, 201);
    assert.equal(response.body.data.role, 'member');

    const dbUser = await h.pool.query<{ role: string }>(
        "SELECT role FROM users WHERE email = 'mallory@test.local'"
    );

    assert.equal(dbUser.rows[0].role, 'member');
});

test('register validates input and never returns password_hash', async () => {
    const missingName = await h.api('POST', '/api/auth/register', {
        body: { name: '', email: 'missing@test.local', password: 'Password123!' },
    });
    assert.equal(missingName.status, 400);

    const invalidEmail = await h.api('POST', '/api/auth/register', {
        body: { name: 'Bad Email', email: 'not-an-email', password: 'Password123!' },
    });
    assert.equal(invalidEmail.status, 400);

    const shortPassword = await h.api('POST', '/api/auth/register', {
        body: { name: 'Short', email: 'short@test.local', password: 'short' },
    });
    assert.equal(shortPassword.status, 400);

    const longEmail = await h.api('POST', '/api/auth/register', {
        body: {
            name: 'Long Email',
            email: `${'a'.repeat(250)}@test.local`,
            password: 'Password123!',
        },
    });
    assert.equal(longEmail.status, 400);

    const longPassword = await h.api('POST', '/api/auth/register', {
        body: {
            name: 'Long Password',
            email: 'long73@test.local',
            password: 'a'.repeat(73),
        },
    });
    assert.equal(longPassword.status, 400);

    const ok = await h.api('POST', '/api/auth/register', {
        body: { name: 'Alice', email: 'alice@test.local', password: 'Password123!' },
    });

    assert.equal(ok.status, 201);
    assert.equal(ok.body.data.role, 'member');
    assert.equal(ok.body.data.password_hash, undefined);
    assert.ok(!ok.text.includes('password_hash'));
});

test('case 12: wrong password and unknown email return 401 with the same message', async () => {
    const wrongPassword = await h.api('POST', '/api/auth/login', {
        body: { email: 'member1@test.local', password: 'wrong-password' },
    });

    const unknownEmail = await h.api('POST', '/api/auth/login', {
        body: { email: 'nobody@test.local', password: 'wrong-password' },
    });

    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.equal(wrongPassword.body.message, unknownEmail.body.message);
});

test('login returns a token and user without password_hash', async () => {
    const response = await h.api('POST', '/api/auth/login', {
        body: { email: 'member1@test.local', password: 'Member1234!' },
    });

    assert.equal(response.status, 200);
    assert.equal(typeof response.body.data.token, 'string');
    assert.equal(response.body.data.user.role, 'member');
    assert.equal(response.body.data.user.password_hash, undefined);
});

test('72-byte password is accepted', async () => {
    const password72 = 'a'.repeat(72);

    const registered = await h.api('POST', '/api/auth/register', {
        body: {
            name: 'Exactly Seventy Two',
            email: 'exactly72@test.local',
            password: password72,
        },
    });
    assert.equal(registered.status, 201);

    const loggedIn = await h.api('POST', '/api/auth/login', {
        body: { email: 'exactly72@test.local', password: password72 },
    });
    assert.equal(loggedIn.status, 200);
});
