import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isRoomOrigin } from './environment.mjs';
test('room UI is limited to the public arcade and LAN development origin', () => {
  for (const origin of ['https://arcade.jasondaemon.net', 'https://dev.jasondaemon.net']) assert.equal(isRoomOrigin(origin), true);
  for (const origin of ['https://www.jasondaemon.net', 'http://arcade.jasondaemon.net', 'https://arcade.jasondaemon.net.example.org', 'null']) assert.equal(isRoomOrigin(origin), false);
});
