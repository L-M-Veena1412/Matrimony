/* eslint-disable no-console */
const baseUrl = process.env.SMOKE_BASE_URL || `http://localhost:${process.env.PORT || 5000}/api`;

const randomSuffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

const userA = {
    name: `SmokeA_${randomSuffix}`,
    email: `smokea_${randomSuffix}@mail.test`,
    password: 'Pass@123',
    gender: 'male',
    dob: '1995-01-01',
    mobile: `9${String(Math.floor(100000000 + Math.random() * 899999999))}`,
};

const userB = {
    name: `SmokeB_${randomSuffix}`,
    email: `smokeb_${randomSuffix}@mail.test`,
    password: 'Pass@123',
    gender: 'female',
    dob: '1996-01-01',
    mobile: `8${String(Math.floor(100000000 + Math.random() * 899999999))}`,
};

const call = async (method, path, token, body) => {
    const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });

    let data = null;
    try {
        data = await res.json();
    } catch (_error) {
        data = null;
    }

    if (!res.ok) {
        throw new Error(`${method} ${path} failed: ${res.status} ${JSON.stringify(data)}`);
    }

    return data;
};

(async () => {
    try {
        console.log(`Smoke e2e base URL: ${baseUrl}`);

        await call('GET', '/countries');
        console.log('OK countries');

        const regA = await call('POST', '/users', null, userA);
        const regB = await call('POST', '/users', null, userB);
        console.log('OK register A/B');

        const loginA = await call('POST', '/users/login', null, { email: userA.email, password: userA.password });
        const loginB = await call('POST', '/users/login', null, { email: userB.email, password: userB.password });
        console.log('OK login A/B');

        const tokenA = loginA.token;
        const tokenB = loginB.token;

        const profileA = await call('GET', '/users/profile', tokenA);
        const profileB = await call('GET', '/users/profile', tokenB);
        console.log('OK profile A/B');

        await call('PUT', '/users/profile', tokenA, { aboutMe: 'Smoke flow profile update check' });
        console.log('OK update profile A');

        await call('GET', '/users', tokenA);
        console.log('OK list profiles');

        await call('POST', `/users/interest/${profileB._id}`, tokenA);
        console.log('OK send interest A->B');

        const interestsReceivedB = await call('GET', '/users/interests-received', tokenB);
        if (!Array.isArray(interestsReceivedB) || interestsReceivedB.length === 0) {
            throw new Error('Expected at least one received interest for user B');
        }

        const interestId = interestsReceivedB[0]._id;
        await call('PUT', `/users/interests/${interestId}/status`, tokenB, { status: 'accepted' });
        console.log('OK update interest status by receiver');

        await call('POST', '/messages', tokenA, {
            receiverId: profileB._id,
            content: 'Smoke test message',
        });
        console.log('OK send message A->B');

        await call('GET', `/messages/${profileA._id}`, tokenB);
        await call('GET', '/messages/conversations', tokenA);
        console.log('OK messages and conversations');

        console.log('SMOKE_E2E_PASS');
    } catch (error) {
        console.error('SMOKE_E2E_FAIL', error.message);
        process.exit(1);
    }
})();
