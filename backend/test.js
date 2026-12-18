const assert = require('assert');
const http = require('http');
const { server } = require('./server');

function request(port, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const data = body !== null ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: data
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(data),
            }
          : {},
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: raw ? JSON.parse(raw) : null });
          } catch {
            resolve({ status: res.statusCode, body: raw });
          }
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function runTests() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  let createdId = null;

  try {
    console.log('1. Testing GET /notes...');
    const getInitial = await request(port, 'GET', '/notes');
    assert.strictEqual(getInitial.status, 200);
    assert(Array.isArray(getInitial.body));

    console.log('2. Testing POST /notes (empty title validation)...');
    const emptyTitle = await request(port, 'POST', '/notes', {
      title: '   ',
      content: 'Should fail',
    });
    assert.strictEqual(emptyTitle.status, 400);
    assert(emptyTitle.body.error);

    console.log('3. Testing POST /notes (create valid note)...');
    const created = await request(port, 'POST', '/notes', {
      title: 'API Test Note',
      content: '# Groceries\n- Milk\n- **Bread**',
      tags: ['test', 'api'],
      colour: '#DBEAFE',
      pinned: true,
    });
    assert.strictEqual(created.status, 201);
    assert(created.body.id);
    assert.strictEqual(created.body.title, 'API Test Note');
    assert.strictEqual(created.body.pinned, true);
    assert(created.body.createdAt);
    createdId = created.body.id;

    console.log('4. Testing PUT /notes/:id (update note)...');
    const updated = await request(port, 'PUT', `/notes/${createdId}`, {
      title: 'API Test Note Updated',
      pinned: false,
    });
    assert.strictEqual(updated.status, 200);
    assert.strictEqual(updated.body.title, 'API Test Note Updated');
    assert.strictEqual(updated.body.pinned, false);

    console.log('5. Testing PUT /notes/invalid-id...');
    const badPut = await request(port, 'PUT', '/notes/not-a-uuid', {
      title: 'Invalid',
    });
    assert.strictEqual(badPut.status, 400);

    console.log('6. Testing PUT missing note ID...');
    const missingPut = await request(
      port,
      'PUT',
      '/notes/00000000-0000-4000-8000-000000000000',
      { title: 'Missing' }
    );
    assert.strictEqual(missingPut.status, 404);

    console.log('7. Testing DELETE /notes/:id...');
    const deleted = await request(port, 'DELETE', `/notes/${createdId}`);
    assert.strictEqual(deleted.status, 200);

    console.log('8. Testing DELETE /notes/:id twice safely...');
    const deletedTwice = await request(port, 'DELETE', `/notes/${createdId}`);
    assert.strictEqual(deletedTwice.status, 404);
    assert(deletedTwice.body.error);

    console.log('9. Testing DELETE /notes/invalid-id...');
    const badDelete = await request(port, 'DELETE', '/notes/bad-id-123');
    assert.strictEqual(badDelete.status, 400);

    console.log('ALL BACKEND API TESTS PASSED!');
  } finally {
    server.close();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  server.close();
  process.exit(1);
});
