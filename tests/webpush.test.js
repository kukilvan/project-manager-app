// Checks the hand-written cryptography of the reminders (pb/pb_hooks/pm/webpush.js, spec 12 § 3.3, ADR 0028) against node:crypto: hashes, AES-128-GCM, the curve,
// the example of RFC 8291 § 5 byte for byte, the signed token of RFC 8292, a message made for a phone and read by it, wrong points and keys refused.
// The module is loaded as PocketBase's require() does; the same code in the real engine is run by tests/pb-push.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { hookModule, readPush, pushPhone } from './push-helper.js';

const W = hookModule('webpush.js');
const random = (n) => new Uint8Array(crypto.randomBytes(n));
const buf = (s) => Buffer.from(s, 'base64url');

test('bytes: UTF-8 with Hebrew and emoji, base64url both ways', () => {
  for (const s of ['', 'a', 'Спросить про двери', 'משימה דחופה', '🔔 ok 😀', 'half \ud83d pair']) assert.deepEqual(Buffer.from(W.utf8(s)), Buffer.from(s, 'utf8'));
  for (let n = 0; n < 70; n++) { const b = random(n); assert.equal(W.b64(b), Buffer.from(b).toString('base64url')); assert.deepEqual(W.unb64(W.b64(b)), b); }
  assert.deepEqual(W.unb64('+/+/+w=='), new Uint8Array(Buffer.from('+/+/+w==', 'base64')));
  assert.throws(() => W.unb64('ab*c')); assert.throws(() => W.unb64('abcde'));
});

test('SHA-256 and HMAC equal node:crypto at every length around a block', () => {
  for (let n = 0; n < 140; n++) {
    const b = random(n);
    assert.deepEqual(Buffer.from(W.sha256(b)), crypto.createHash('sha256').update(b).digest());
    assert.deepEqual(Buffer.from(W.hmac(b, b)), crypto.createHmac('sha256', b).update(b).digest());
  }
});

test('AES-128-GCM equals node:crypto', () => {
  for (const n of [0, 1, 15, 16, 17, 100, 700]) {
    const key = random(16); const nonce = random(12); const plain = random(n);
    const c = crypto.createCipheriv('aes-128-gcm', key, nonce);
    assert.deepEqual(Buffer.from(W.aesGcm(key, nonce, plain)), Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]), `${n} bytes`);
  }
});

test('the curve: public keys and shared secrets equal node:crypto', () => {
  for (let i = 0; i < 20; i++) {
    const a = crypto.createECDH('prime256v1'); a.generateKeys(); const b = crypto.createECDH('prime256v1'); b.generateKeys();
    const priv = new Uint8Array(Buffer.concat([Buffer.alloc(32), a.getPrivateKey()]).subarray(-32));
    assert.deepEqual(Buffer.from(W.publicOf(priv)), a.getPublicKey());
    assert.deepEqual(Buffer.from(W.sharedSecret(priv, new Uint8Array(b.getPublicKey()))), a.computeSecret(b.getPublicKey()));
  }
  const small = new Uint8Array(32); small[31] = 1;
  assert.equal(Buffer.from(W.publicOf(small)).toString('hex').slice(2, 66), '6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296');
});

test('a wrong point and a wrong private key are refused', () => {
  const e = crypto.createECDH('prime256v1'); const good = new Uint8Array(e.generateKeys());
  assert.ok(W.readPoint(good));
  const bent = good.slice(); bent[64] ^= 1; assert.throws(() => W.readPoint(bent), /not on the curve/);
  assert.throws(() => W.readPoint(good.slice(0, 64)), /uncompressed/);
  assert.throws(() => W.readPoint(new Uint8Array(e.getPublicKey(null, 'compressed'))), /uncompressed/);
  const over = good.slice(); over.fill(255, 1, 33); assert.throws(() => W.readPoint(over), /not on the curve/);
  assert.throws(() => W.publicOf(new Uint8Array(32)), /private key/);
  assert.throws(() => W.publicOf(new Uint8Array(32).fill(255)), /private key/);
});

test('the example of RFC 8291 § 5 comes out byte for byte', () => {
  const body = W.encrypt({ p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
    W.utf8('When I grow up, I want to be a watermelon'), null, { salt: W.unb64('DGv6ra1nlYgDCS1FRnbzlw'), priv: W.unb64('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw') });
  assert.equal(W.b64(body), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

test('a whole request: the phone reads the message, the push service accepts the signature', () => {
  const keys = W.makeKeys(random); const phone = pushPhone('https://updates.push.services.mozilla.com/wpush/v2/abc');
  const message = { web_push: 8030, notification: { title: 'Срочное дело', body: 'Спросить про двери — сегодня до 12:00' } };
  const now = Date.UTC(2026, 11, 27, 5, 30);
  const r = W.pushRequest(phone.sub, keys, message, { subject: 'https://pm.test', now, ttl: 43200, topic: 'urgent' }, random);
  assert.equal(r.url, phone.sub.endpoint); assert.equal(r.method, 'POST'); assert.ok(r.body instanceof Uint8Array, 'the engine sends only a Uint8Array right');
  assert.deepEqual([r.headers['Content-Encoding'], r.headers.TTL, r.headers.Urgency, r.headers.Topic], ['aes128gcm', '43200', 'high', 'urgent']);
  const got = readPush(phone, r.headers, r.body);
  assert.deepEqual(got.message, message);
  assert.deepEqual(got.claims, { aud: 'https://updates.push.services.mozilla.com', exp: now / 1000 + 12 * 3600, sub: 'https://pm.test' });
  assert.equal(got.key, keys.pub); assert.equal(buf(keys.pub).length, 65); assert.equal(buf(keys.priv).length, 32);
  const other = W.pushRequest(phone.sub, keys, message, { subject: 'https://pm.test', now, ttl: 60 }, random);
  assert.notDeepEqual(other.body, r.body, 'a new salt and key every time'); assert.equal(other.headers.Topic, undefined);
  const forged = { ...r.headers, Authorization: r.headers.Authorization.replace(/k=.*/, `k=${W.makeKeys(random).pub}`) };
  assert.throws(() => readPush(phone, forged, r.body), /signature/);
});

test('twenty signatures are all good; a message over one record and a short auth are refused', () => {
  const keys = W.makeKeys(random); const phone = pushPhone('https://web.push.apple.com/x');
  for (let i = 0; i < 20; i++) readPush(phone, { Authorization: `vapid t=${W.vapidToken(keys, { audience: 'https://web.push.apple.com', exp: i, subject: 'https://pm.test' }, random)}, k=${keys.pub}` }, null);
  assert.throws(() => W.encrypt(phone.sub, new Uint8Array(4000), random), /too long/);
  assert.throws(() => W.encrypt({ ...phone.sub, auth: 'AAAA' }, W.utf8('x'), random), /16 bytes/);
});
