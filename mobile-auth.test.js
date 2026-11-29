import test from "node:test";
import assert from "node:assert/strict";
import { createMobileAuthHandler, MOBILE_AUTH_REDIRECT } from "./mobile-auth.js";

test("Android callbacks exchange the PKCE code once and ignore unrelated links", async () => {
  const codes = [];
  const client = { auth: { async exchangeCodeForSession(code) {
    codes.push(code);
    return { data: { session: {} }, error: null };
  } } };
  const handle = createMobileAuthHandler(client);
  assert.equal(await handle("https://bachenora.com/?code=wrong"), false);
  assert.equal(await handle(`${MOBILE_AUTH_REDIRECT}.other?code=wrong`), false);
  const url = `${MOBILE_AUTH_REDIRECT}?code=valid`;
  assert.deepEqual(await Promise.all([handle(url), handle(url)]), [true, true]);
  assert.equal(await handle(url), false);
  assert.deepEqual(codes, ["valid"]);
});

test("Android callbacks surface provider and exchange errors and allow retry", async () => {
  let attempts = 0;
  const client = { auth: { async exchangeCodeForSession() {
    attempts++;
    return { error: attempts === 1 ? new Error("expired") : null, data: { session: {} } };
  } } };
  const handle = createMobileAuthHandler(client);
  await assert.rejects(handle(`${MOBILE_AUTH_REDIRECT}#error_description=Enlace+caducado`), /Enlace caducado/);
  await assert.rejects(handle(MOBILE_AUTH_REDIRECT), /codigo valido/);
  const link = `${MOBILE_AUTH_REDIRECT}?code=valid`;
  await assert.rejects(handle(link), /expired/);
  assert.equal(await handle(link), true);
  assert.equal(attempts, 2);
});
