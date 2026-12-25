// The other side of Web Push for the tests: a phone with its keys, reading a message as the phone and the push service do (node:crypto), a fake push service on 127.0.0.1.
// Shared by tests/webpush.test.js, tests/urgent.test.js and tests/pb-push.test.js; not a test itself. hookModule() loads a file of pb/pb_hooks/pm/ as PocketBase's require() does.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';

export function hookModule(name) {
  const mod = { exports: {} };
  new Function('module', 'exports', fs.readFileSync(new URL(`../pb/pb_hooks/pm/${name}`, import.meta.url), 'utf8'))(mod, mod.exports);
  return mod.exports;
}

// A phone: { ecdh, auth, sub: { endpoint, p256dh, auth } }
export function pushPhone(endpoint) {
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys(); const auth = crypto.randomBytes(16);
  return { ecdh, auth, sub: { endpoint, p256dh: ecdh.getPublicKey('base64url'), auth: auth.toString('base64url') } };
}

const hkdf = (salt, ikm, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, n));

// Checks the signature and decrypts the body; { message, claims, key }. body null — only the signature
export function readPush(phone, headers, body) {
  const auth = headers.Authorization || headers.authorization;
  const [, token, key] = /^vapid t=([\w.-]+), k=([\w-]+)$/.exec(auth);
  const [head, claims, sig] = token.split('.'); const point = Buffer.from(key, 'base64url');
  const pub = crypto.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') } });
  if (!crypto.verify('sha256', Buffer.from(`${head}.${claims}`), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url'))) throw new Error('bad signature');
  const out = { message: null, claims: JSON.parse(Buffer.from(claims, 'base64url')), key };
  if (!body) return out;
  const b = Buffer.from(body); const salt = b.subarray(0, 16); const idLen = b[20]; const theirs = b.subarray(21, 21 + idLen); const data = b.subarray(21 + idLen);
  const ikm = hkdf(phone.auth, phone.ecdh.computeSecret(theirs), Buffer.concat([Buffer.from('WebPush: info\0'), phone.ecdh.getPublicKey(), theirs]), 32);
  const d = crypto.createDecipheriv('aes-128-gcm', hkdf(salt, ikm, 'Content-Encoding: aes128gcm\0', 16), hkdf(salt, ikm, 'Content-Encoding: nonce\0', 12));
  d.setAuthTag(data.subarray(-16));
  const plain = Buffer.concat([d.update(data.subarray(0, -16)), d.final()]);
  if (plain[plain.length - 1] !== 2) throw new Error('bad padding');
  out.message = JSON.parse(plain.subarray(0, -1).toString('utf8'));
  return out;
}

// A push service: answers with `status` (per path in `answers`, else 201) and keeps every request. status 0 — the connection is cut without an answer
export async function fakePushService() {
  const got = []; const answers = new Map();
  const srv = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', () => {
      got.push({ path: req.url, headers: req.headers, body: Buffer.concat(parts) });
      const status = answers.get(req.url) ?? 201;
      if (!status) { req.socket.destroy(); return; }
      res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(status < 300 ? '' : JSON.stringify({ reason: `Fake${status}` }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { origin: `http://127.0.0.1:${srv.address().port}`, got, answers, stop: () => new Promise((r) => { srv.closeAllConnections(); srv.close(r); }) };
}
