// Web Push for PocketBase's hooks: makes the server's key pair, signs a message (VAPID, RFC 8292) and encrypts it for one phone (RFC 8291), in plain JavaScript.
// PocketBase's JS engine has no elliptic curves and no AES, so they are here (ADR 0028). Hand-written CommonJS in the syntax the engine runs; loaded by pm/push.js.
// Pure: random bytes come from the caller as random(n) → Uint8Array, the time as a number. They protect the text of a reminder and the right to send, no sign-in.
// Checked by tests/webpush.test.js: the example of RFC 8291, signatures and messages against node:crypto.
//
// Contents:
// - utf8(), b64(), unb64(), fromHex(), concat() — bytes
// - sha256(), hmac() — hashes
// - curve P-256: publicOf(), sharedSecret(), sign(), readPoint()
// - aesGcm() — AES-128-GCM
// - makeKeys(), vapidToken(), encrypt(), pushRequest() — what pm/push.js uses

// ---------- bytes ----------

function utf8(text) {
  const s = String(text); const out = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c < 0xe000) {
      const low = c < 0xdc00 && i + 1 < s.length ? s.charCodeAt(i + 1) : 0;
      if (low >= 0xdc00 && low < 0xe000) { c = 0x10000 + ((c - 0xd800) << 10) + (low - 0xdc00); i++; } else c = 0xfffd; // half of a pair
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
// base64url without padding, as push subscriptions and JWT write it
function b64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    out += B64[n >> 18] + B64[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += B64[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += B64[n & 63];
  }
  return out;
}
// Plain base64 and padding are read too; anything else throws
function unb64(text) {
  const s = String(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (!/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1) throw new Error('webpush: not base64url');
  const out = []; let acc = 0; let bits = 0;
  for (let i = 0; i < s.length; i++) {
    acc = ((acc << 6) | B64.indexOf(s[i])) & 0xffff; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); }
  }
  return Uint8Array.from(out);
}
function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}
function toHex(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
  return s;
}
function concat(list) {
  let n = 0; list.forEach(function (a) { n += a.length; });
  const out = new Uint8Array(n); let at = 0;
  list.forEach(function (a) { out.set(a, at); at += a.length; });
  return out;
}

// ---------- SHA-256, HMAC ----------

// The first 32 bits of the fraction of a root of the first primes: how the standard defines its constants
const K = []; const H0 = [];
(function () {
  const frac = function (x) { return ((x - Math.floor(x)) * 4294967296) | 0; };
  for (let n = 2; K.length < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (!prime) continue;
    if (H0.length < 8) H0.push(frac(Math.pow(n, 1 / 2)));
    K.push(frac(Math.pow(n, 1 / 3)));
  }
})();

function sha256(bytes) {
  const len = bytes.length; const total = (((len + 8) >> 6) + 1) << 6;
  const m = new Uint8Array(total); m.set(bytes); m[len] = 0x80;
  const bitLen = len * 8;
  for (let i = 0; i < 4; i++) m[total - 1 - i] = (bitLen >>> (8 * i)) & 255;
  const h = H0.slice(); const w = new Array(64);
  const rot = function (x, n) { return (x >>> n) | (x << (32 - n)); };
  for (let at = 0; at < total; at += 64) {
    for (let i = 0; i < 16; i++) w[i] = (m[at + 4 * i] << 24) | (m[at + 4 * i + 1] << 16) | (m[at + 4 * i + 2] << 8) | m[at + 4 * i + 3];
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15]; const b = w[i - 2];
      w[i] = (w[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + w[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) | 0;
    }
    const v = h.slice();
    for (let i = 0; i < 64; i++) {
      const e = v[4]; const a = v[0];
      const t1 = (v[7] + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & v[5]) ^ (~e & v[6])) + K[i] + w[i]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & v[1]) ^ (a & v[2]) ^ (v[1] & v[2]))) | 0;
      v[7] = v[6]; v[6] = v[5]; v[5] = e; v[4] = (v[3] + t1) | 0; v[3] = v[2]; v[2] = v[1]; v[1] = a; v[0] = (t1 + t2) | 0;
    }
    for (let i = 0; i < 8; i++) h[i] = (h[i] + v[i]) | 0;
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = (h[i >> 2] >>> (24 - 8 * (i & 3))) & 255;
  return out;
}
function hmac(key, bytes) {
  const k = new Uint8Array(64); k.set(key.length > 64 ? sha256(key) : key);
  const inner = k.map(function (x) { return x ^ 0x36; }); const outer = k.map(function (x) { return x ^ 0x5c; });
  return sha256(concat([outer, sha256(concat([inner, bytes]))]));
}

// ---------- the curve P-256 ----------

const big = function (hex) { return BigInt('0x' + hex); };
const ZERO = BigInt(0); const ONE = BigInt(1); const TWO = BigInt(2); const THREE = BigInt(3); const EIGHT = BigInt(8);
const P = big('ffffffff00000001000000000000000000000000ffffffffffffffffffffffff');
const N = big('ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
const B = big('5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b');
const G = { x: big('6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), y: big('4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5') };

function mod(a, m) { const r = a % m; return r < ZERO ? r + m : r; }
function inverse(a, m) {
  let r0 = m; let r1 = mod(a, m); let t0 = ZERO; let t1 = ONE;
  while (r1 !== ZERO) { const q = r0 / r1; const r = r0 - q * r1; r0 = r1; r1 = r; const t = t0 - q * t1; t0 = t1; t1 = t; }
  return mod(t0, m);
}
// Points in Jacobian coordinates [X, Y, Z]; Z = 0 — the point at infinity
function twice(p) {
  if (p[2] === ZERO || p[1] === ZERO) return [ONE, ONE, ZERO];
  const zz = p[2] * p[2] % P; const yy = p[1] * p[1] % P; const beta = p[0] * yy % P;
  const alpha = mod(THREE * (p[0] - zz) * (p[0] + zz), P);
  const x = mod(alpha * alpha - EIGHT * beta, P);
  return [x, mod(alpha * (TWO * TWO * beta - x) - EIGHT * yy * yy, P), mod(TWO * p[1] * p[2], P)];
}
// p + q, q is an affine point { x, y }
function add(p, q) {
  if (p[2] === ZERO) return [q.x, q.y, ONE];
  const zz = p[2] * p[2] % P; const u = q.x * zz % P; const s = q.y * zz % P * p[2] % P;
  const h = mod(u - p[0], P); const r = mod(s - p[1], P);
  if (h === ZERO) return r === ZERO ? twice(p) : [ONE, ONE, ZERO];
  const hh = h * h % P; const hhh = hh * h % P; const v = p[0] * hh % P;
  const x = mod(r * r - hhh - TWO * v, P);
  return [x, mod(r * (v - x) - p[1] * hhh, P), p[2] * h % P];
}
// k · point → { x, y }
function times(k, point) {
  const bits = k.toString(2); let acc = [ONE, ONE, ZERO];
  for (let i = 0; i < bits.length; i++) { acc = twice(acc); if (bits[i] === '1') acc = add(acc, point); }
  if (acc[2] === ZERO) throw new Error('webpush: the point at infinity');
  const zi = inverse(acc[2], P); const zz = zi * zi % P;
  return { x: acc[0] * zz % P, y: acc[1] * zz % P * zi % P };
}

function toBig(bytes) { return big(toHex(bytes) || '0'); }
function bytes32(n) { let s = n.toString(16); while (s.length < 64) s = '0' + s; return fromHex(s); }
function scalarOf(bytes) {
  const d = toBig(bytes);
  if (bytes.length !== 32 || d === ZERO || d >= N) throw new Error('webpush: not a private key');
  return d;
}
// A random number from 1 to N - 1, as 32 bytes
function randomScalar(random) {
  for (;;) { const b = random(32); const d = toBig(b); if (d !== ZERO && d < N) return b; }
}
// 65 bytes (0x04, x, y) → the point; a point that is not on the curve is refused, or a phone could learn bits of a private key
function readPoint(bytes) {
  if (bytes.length !== 65 || bytes[0] !== 4) throw new Error('webpush: not an uncompressed point');
  const x = toBig(bytes.slice(1, 33)); const y = toBig(bytes.slice(33));
  if (x >= P || y >= P || mod(y * y - (x * x % P * x - THREE * x + B), P) !== ZERO) throw new Error('webpush: the point is not on the curve');
  return { x: x, y: y };
}
function publicOf(priv) { const q = times(scalarOf(priv), G); return concat([Uint8Array.from([4]), bytes32(q.x), bytes32(q.y)]); }
function sharedSecret(priv, pub) { return bytes32(times(scalarOf(priv), readPoint(pub)).x); }
// ECDSA with SHA-256 → 64 bytes r, s, as JWT wants them
function sign(priv, bytes, random) {
  const d = scalarOf(priv); const e = toBig(sha256(bytes));
  for (;;) {
    const k = toBig(randomScalar(random));
    const r = times(k, G).x % N; if (r === ZERO) continue;
    const s = inverse(k, N) * ((e + r * d) % N) % N; if (s === ZERO) continue;
    return concat([bytes32(r), bytes32(s)]);
  }
}

// ---------- AES-128-GCM ----------

const SBOX = [];
(function () {
  // the S-box by its definition: the inverse in GF(2^8), then the affine step
  let p = 1; let q = 1;
  do {
    p = (p ^ (p << 1) ^ (p & 0x80 ? 0x11b : 0)) & 255;
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 0x80) q ^= 0x09;
    const x = q ^ ((q << 1) | (q >> 7)) ^ ((q << 2) | (q >> 6)) ^ ((q << 3) | (q >> 5)) ^ ((q << 4) | (q >> 4));
    SBOX[p] = (x ^ 0x63) & 255;
  } while (p !== 1);
  SBOX[0] = 0x63;
})();

function expandKey(key) {
  const w = Array.from(key); let rcon = 1;
  for (let i = 16; i < 176; i += 4) {
    let t = w.slice(i - 4, i);
    if (i % 16 === 0) { t = [SBOX[t[1]] ^ rcon, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]]; rcon = (rcon << 1) ^ (rcon & 0x80 ? 0x11b : 0); }
    for (let j = 0; j < 4; j++) w.push(w[i - 16 + j] ^ t[j]);
  }
  return w;
}
function encryptBlock(w, block) {
  let s = []; for (let i = 0; i < 16; i++) s.push(block[i] ^ w[i]);
  const x2 = function (a) { return ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 255; };
  for (let round = 1; round <= 10; round++) {
    const t = []; for (let i = 0; i < 16; i++) t.push(SBOX[s[(i + 4 * (i % 4)) % 16]]); // the S-box and the shift of rows
    if (round < 10) {
      for (let c = 0; c < 16; c += 4) {
        const a = t.slice(c, c + 4); const all = a[0] ^ a[1] ^ a[2] ^ a[3];
        for (let i = 0; i < 4; i++) t[c + i] = a[i] ^ all ^ x2(a[i] ^ a[(i + 1) % 4]);
      }
    }
    s = t.map(function (v, i) { return v ^ w[16 * round + i]; });
  }
  return s;
}
// The multiplication of GCM: two 128-bit values as four 32-bit words
function gmul(x, h) {
  const z = [0, 0, 0, 0]; const v = h.slice();
  for (let i = 0; i < 128; i++) {
    if ((x[i >> 5] >>> (31 - (i & 31))) & 1) { z[0] ^= v[0]; z[1] ^= v[1]; z[2] ^= v[2]; z[3] ^= v[3]; }
    const odd = v[3] & 1;
    v[3] = (v[3] >>> 1) | (v[2] << 31); v[2] = (v[2] >>> 1) | (v[1] << 31); v[1] = (v[1] >>> 1) | (v[0] << 31); v[0] >>>= 1;
    if (odd) v[0] ^= 0xe1000000;
  }
  return z;
}
function word(b, i) { return ((b[i] || 0) << 24) | ((b[i + 1] || 0) << 16) | ((b[i + 2] || 0) << 8) | (b[i + 3] || 0); }
// key 16 bytes, nonce 12 bytes, no additional data → the ciphertext and its 16-byte tag
function aesGcm(key, nonce, plain) {
  const w = expandKey(key);
  const pad = function (n) { return encryptBlock(w, concat([nonce, Uint8Array.from([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255])])); };
  const zero = encryptBlock(w, new Uint8Array(16)); const h = [word(zero, 0), word(zero, 4), word(zero, 8), word(zero, 12)];
  const out = new Uint8Array(plain.length + 16); let y = [0, 0, 0, 0];
  const mix = function (a) { y = gmul([y[0] ^ a[0], y[1] ^ a[1], y[2] ^ a[2], y[3] ^ a[3]], h); };
  for (let at = 0, n = 2; at < plain.length; at += 16, n++) {
    const stream = pad(n); const part = [];
    for (let i = 0; i < 16 && at + i < plain.length; i++) { part[i] = plain[at + i] ^ stream[i]; out[at + i] = part[i]; }
    mix([word(part, 0), word(part, 4), word(part, 8), word(part, 12)]);
  }
  mix([0, 0, 0, plain.length * 8]);
  const last = pad(1);
  for (let i = 0; i < 16; i++) out[plain.length + i] = last[i] ^ ((y[i >> 2] >>> (24 - 8 * (i & 3))) & 255);
  return out;
}

// ---------- the message ----------

const RECORD = 4096; // the size push services accept; a message is one record

// A new key pair of the server, both parts in base64url
function makeKeys(random) { const priv = randomScalar(random); return { pub: b64(publicOf(priv)), priv: b64(priv) }; }

// The signed permission to send (RFC 8292): for one push service (`audience`), until `exp` (seconds), from `subject` (https: or mailto:)
function vapidToken(keys, opts, random) {
  const part = function (o) { return b64(utf8(JSON.stringify(o))); };
  const text = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: opts.audience, exp: opts.exp, sub: opts.subject });
  return text + '.' + b64(sign(unb64(keys.priv), utf8(text), random));
}

// The encrypted body for the phone's keys { p256dh, auth } (RFC 8291). fixed = { salt, priv } only in the test with the example of the RFC
function encrypt(sub, plain, random, fixed) {
  if (plain.length > RECORD - 103) throw new Error('webpush: the message is too long');
  const theirs = unb64(sub.p256dh); const auth = unb64(sub.auth);
  if (auth.length !== 16) throw new Error('webpush: auth is not 16 bytes');
  const salt = fixed ? fixed.salt : random(16); const priv = fixed ? fixed.priv : randomScalar(random);
  const ours = publicOf(priv); const one = Uint8Array.from([1]);
  const secret = hmac(hmac(auth, sharedSecret(priv, theirs)), concat([utf8('WebPush: info\0'), theirs, ours, one]));
  const prk = hmac(salt, secret);
  const key = hmac(prk, concat([utf8('Content-Encoding: aes128gcm\0'), one])).slice(0, 16);
  const nonce = hmac(prk, concat([utf8('Content-Encoding: nonce\0'), one])).slice(0, 12);
  const head = Uint8Array.from([0, 0, RECORD >> 8, RECORD & 255, ours.length]);
  return concat([salt, head, ours, aesGcm(key, nonce, concat([plain, Uint8Array.from([2])]))]);
}

const TOKEN_LIFE = 12 * 3600; // seconds; push services accept at most a day
// The request to the push service. sub = { endpoint, p256dh, auth }; opts = { subject, now (ms), ttl (seconds), topic }
function pushRequest(sub, keys, message, opts, random) {
  const token = vapidToken(keys, { audience: sub.endpoint.match(/^https?:\/\/[^/]+/)[0], exp: Math.floor(opts.now / 1000) + TOKEN_LIFE, subject: opts.subject }, random);
  const headers = {
    'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', TTL: String(opts.ttl), Urgency: 'high',
    Authorization: 'vapid t=' + token + ', k=' + keys.pub,
  };
  if (opts.topic) headers.Topic = opts.topic;
  return { url: sub.endpoint, method: 'POST', headers: headers, body: encrypt(sub, utf8(JSON.stringify(message)), random) };
}

module.exports = {
  utf8: utf8, b64: b64, unb64: unb64, fromHex: fromHex, sha256: sha256, hmac: hmac, publicOf: publicOf, sharedSecret: sharedSecret, sign: sign, readPoint: readPoint,
  aesGcm: aesGcm, makeKeys: makeKeys, vapidToken: vapidToken, encrypt: encrypt, pushRequest: pushRequest,
};
