import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import {
    login,
    registerAndLogin,
    setupTestApp,
    type TestContext,
} from './setup';

let h: TestContext;
let adminToken: string;
let memberToken: string;
let member2Token: string;
let race1Token: string;
let race2Token: string;
let member2MonitorBorrowId: string;
let raceBorrowId: string;
let raceWinnerToken: string;

const bangkokToday = (): string => {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Bangkok',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());

    const get = (type: string): string =>
        parts.find((part) => part.type === type)?.value ?? '';

    return `${get('year')}-${get('month')}-${get('day')}`;
};

const addDays = (date: string, days: number): string => {
    const result = new Date(`${date}T00:00:00.000Z`);
    result.setUTCDate(result.getUTCDate() + days);

    return result.toISOString().slice(0, 10);
};

const today = bangkokToday();

before(async () => {
    h = await setupTestApp();

    memberToken = await registerAndLogin(
        h.api,
        'Member One',
        'member1@test.local',
        'Member1234!'
    );

    member2Token = await registerAndLogin(
        h.api,
        'Member Two',
        'member2@test.local',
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

    race1Token = await registerAndLogin(
        h.api,
        'Race One',
        'race1@test.local',
        'Race1234!'
    );

    race2Token = await registerAndLogin(
        h.api,
        'Race Two',
        'race2@test.local',
        'Race1234!'
    );
});

after(async () => {
    if (h) {
        await h.close();
    }
});

const borrow = (
    token: string,
    equipmentId: string | number,
    dueDate = addDays(today, 1)
) =>
    h.api('POST', '/api/borrows', {
        token,
        body: { equipment_id: equipmentId, due_date: dueDate },
    });

const availableQty = async (equipmentId: string): Promise<number> => {
    const result = await h.pool.query<{ available_qty: number }>(
        'SELECT available_qty FROM equipment WHERE id = $1',
        [equipmentId]
    );

    return result.rows[0].available_qty;
};

const activeBorrowCount = async (email: string): Promise<number> => {
    const result = await h.pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM borrow_records br
         JOIN users u ON u.id = br.user_id
         WHERE u.email = $1 AND br.status = 'borrowed'`,
        [email]
    );

    return Number(result.rows[0].count);
};

test('case 5: borrow validates required fields and date format', async () => {
    const missingEquipment = await h.api('POST', '/api/borrows', {
        token: memberToken,
        body: { due_date: addDays(today, 1) },
    });
    assert.equal(missingEquipment.status, 400);

    const badFormat = await borrow(memberToken, h.ids.laptop, '12-12-2026');
    assert.equal(badFormat.status, 400);

    const invalidCalendarDate = await borrow(
        memberToken,
        h.ids.laptop,
        '2026-02-31'
    );
    assert.equal(invalidCalendarDate.status, 400);

    const todayDate = await borrow(memberToken, h.ids.laptop, today);
    assert.equal(todayDate.status, 400);

    const invalidId = await borrow(memberToken, 'abc');
    assert.equal(invalidId.status, 400);

    const hugeId = await borrow(memberToken, '999999999999999999999');
    assert.equal(hugeId.status, 400);

    const unknownEquipment = await borrow(memberToken, '999999');
    assert.equal(unknownEquipment.status, 404);
});

test('case 10: due date later than 14 days returns 400, exactly 14 is accepted', async () => {
    const tooLate = await borrow(
        memberToken,
        h.ids.laptop,
        addDays(today, 15)
    );
    assert.equal(tooLate.status, 400);

    const boundary = await borrow(
        memberToken,
        h.ids.laptop,
        addDays(today, 14)
    );
    assert.equal(boundary.status, 201);
});

test('case 1: successful borrow returns 201 and decrements stock', async () => {
    const before = await availableQty(h.ids.laptop);

    const response = await borrow(memberToken, h.ids.laptop);

    assert.equal(response.status, 201);
    assert.equal(response.body.data.status, 'borrowed');
    assert.equal(await availableQty(h.ids.laptop), before - 1);
});

test('case 2: borrowing out-of-stock equipment returns 409 and stock stays at 0', async () => {
    const response = await borrow(memberToken, h.ids.outOfStock);

    assert.equal(response.status, 409);
    assert.equal(await availableQty(h.ids.outOfStock), 0);
});

test('case 9: a user cannot have more than 3 active borrows', async () => {
    const first = await borrow(member2Token, h.ids.monitor);
    const second = await borrow(member2Token, h.ids.keyboard);
    const third = await borrow(member2Token, h.ids.mouse);

    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.equal(third.status, 201);

    member2MonitorBorrowId = first.body.data.id;

    const fourth = await borrow(member2Token, h.ids.projector);
    assert.equal(fourth.status, 409);

    assert.equal(await activeBorrowCount('member2@test.local'), 3);
});

test('concurrent borrows cannot exceed the 3-item limit', async () => {
    const limitToken = await registerAndLogin(
        h.api,
        'Limit User',
        'limit@test.local',
        'Limit1234!'
    );

    const results = await Promise.all([
        borrow(limitToken, h.ids.laptop),
        borrow(limitToken, h.ids.monitor),
        borrow(limitToken, h.ids.keyboard),
        borrow(limitToken, h.ids.mouse),
    ]);

    const statuses = results.map((result) => result.status).sort();
    assert.deepEqual(statuses, [201, 201, 201, 409]);
    assert.equal(await activeBorrowCount('limit@test.local'), 3);
});

test('case 8: a member cannot return another user record', async () => {
    const response = await h.api(
        'PATCH',
        `/api/borrows/${member2MonitorBorrowId}/return`,
        { token: memberToken }
    );

    assert.equal(response.status, 403);
});

test('cases 6 and 7: return increments stock once; returning twice returns 409', async () => {
    const before = await availableQty(h.ids.monitor);

    const first = await h.api(
        'PATCH',
        `/api/borrows/${member2MonitorBorrowId}/return`,
        { token: member2Token }
    );

    assert.equal(first.status, 200);
    assert.equal(first.body.data.status, 'returned');
    assert.equal(await availableQty(h.ids.monitor), before + 1);

    const second = await h.api(
        'PATCH',
        `/api/borrows/${member2MonitorBorrowId}/return`,
        { token: member2Token }
    );

    assert.equal(second.status, 409);
    assert.equal(await availableQty(h.ids.monitor), before + 1);
});

test('return validates the record id', async () => {
    const invalid = await h.api('PATCH', '/api/borrows/abc/return', {
        token: memberToken,
    });
    assert.equal(invalid.status, 400);

    const unknown = await h.api('PATCH', '/api/borrows/999999/return', {
        token: memberToken,
    });
    assert.equal(unknown.status, 404);
});

test('admin can return another user record', async () => {
    const borrowed = await borrow(memberToken, h.ids.projector);
    assert.equal(borrowed.status, 201);

    const returned = await h.api(
        'PATCH',
        `/api/borrows/${borrowed.body.data.id}/return`,
        { token: adminToken }
    );

    assert.equal(returned.status, 200);
});

test('the 3-item limit also applies to admin', async () => {
    const first = await borrow(adminToken, h.ids.laptop);
    const second = await borrow(adminToken, h.ids.monitor);
    const third = await borrow(adminToken, h.ids.keyboard);

    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.equal(third.status, 201);

    const fourth = await borrow(adminToken, h.ids.mouse);
    assert.equal(fourth.status, 409);

    assert.equal(await activeBorrowCount('admin@test.local'), 3);
});

test('concurrent borrows for the last unit: one 201, one 409, no negative stock', async () => {
    const results = await Promise.all([
        borrow(race1Token, h.ids.multimeter),
        borrow(race2Token, h.ids.multimeter),
    ]);

    const statuses = results.map((result) => result.status).sort();
    assert.deepEqual(statuses, [201, 409]);

    const winnerIndex = results.findIndex((result) => result.status === 201);
    raceBorrowId = results[winnerIndex].body.data.id;
    raceWinnerToken = winnerIndex === 0 ? race1Token : race2Token;

    assert.equal(await availableQty(h.ids.multimeter), 0);
});

test('concurrent duplicate returns: one 200, one 409, stock increments once', async () => {
    const results = await Promise.all([
        h.api('PATCH', `/api/borrows/${raceBorrowId}/return`, {
            token: raceWinnerToken,
        }),
        h.api('PATCH', `/api/borrows/${raceBorrowId}/return`, {
            token: raceWinnerToken,
        }),
    ]);

    const statuses = results.map((result) => result.status).sort();
    assert.deepEqual(statuses, [200, 409]);

    assert.equal(await availableQty(h.ids.multimeter), 1);
});

test('validation order: 401 takes precedence over 400', async () => {
    const response = await h.api('POST', '/api/borrows', {
        body: {
            equipment_id: 'invalid',
            due_date: 'invalid',
        },
    });

    assert.equal(response.status, 401);
});

test('validation order: 400 takes precedence over 404', async () => {
    const response = await borrow(
        memberToken,
        '999999',
        'invalid-date'
    );

    assert.equal(response.status, 400);
});

test('validation order: 404 takes precedence over 409', async () => {
    const token = await registerAndLogin(
        h.api,
        'Validation Order User',
        'validation-order@test.local',
        'Validation123!'
    );

    await borrow(token, h.ids.laptop);
    await borrow(token, h.ids.monitor);
    await borrow(token, h.ids.keyboard);

    const response = await borrow(token, '999999');

    assert.equal(response.status, 404);
});

test('validation order: 403 takes precedence over 409', async () => {
    const response = await h.api(
        'PATCH',
        `/api/borrows/${member2MonitorBorrowId}/return`,
        { token: memberToken }
    );

    assert.equal(response.status, 403);
});