import { test } from 'node:test';
import { exerciseApi } from './support/contract.js';
import { createTestServer } from './support/http-server.js';
test('HTTP contract: auth, filters, admin, parallel booking, cancellation and errors', () => exerciseApi(createTestServer));
