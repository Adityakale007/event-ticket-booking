import { test } from 'node:test';
import { createServer } from 'node:http';
import { exerciseApi } from './support/contract.js';
let expressAvailable = true;
try {
    await import('express');
}
catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND')
        expressAvailable = false;
    else
        throw error;
}
test('Production Express HTTP contract', { skip: expressAvailable ? false : 'Express not installed; run npm install and npm test' }, async () => {
    const { createApp } = await import('../src/app.js');
    await exerciseApi(service => createServer(createApp(service)));
});
