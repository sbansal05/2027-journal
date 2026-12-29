// End-to-end encryption, using only the browser's built-in Web Crypto.
//   password + email --PBKDF2--> stretched secret --HKDF--> a sign-in secret (sent to Supabase) and a locking key (never sent)
//   random 32-byte diary key, stored only after being locked by (1) the locking key and (2) the recovery code
//   diary key --HKDF--> an AES-GCM key for contents and an HMAC key that scrambles page and field names
(() => {
  const S = globalThis.crypto.subtle, enc = new TextEncoder(), dec = new TextDecoder(), ROUNDS = 600000;
  const random = n => globalThis.crypto.getRandomValues(new Uint8Array(n));
  const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
  const hkdf = async (secret, info, length = 32) => new Uint8Array(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('diary-v1:' + info) }, await S.importKey('raw', secret, 'HKDF', false, ['deriveBits']), length * 8));
  const aesKey = raw => S.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  async function lock(key, bytes, label) {
    const iv = random(12), body = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(label) }, key, bytes));
    const out = new Uint8Array(12 + body.length); out.set(iv); out.set(body, 12); return out;
  }
  const unlock = async (key, bytes, label) => new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: enc.encode(label) }, key, bytes.subarray(12)));

  async function stretch(email, password) {
    const base = await S.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    const secret = new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('diary-v1:' + email.trim().toLowerCase()), iterations: ROUNDS }, base, 256));
    // The ending only satisfies password rules that ask for mixed characters.
    return { auth: b64(await hkdf(secret, 'sign-in')) + 'aA1!', key: await aesKey(await hkdf(secret, 'lock')) };
  }
  // Recovery code: 130 random bits, without letters that look alike.
  const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const newCode = () => [...random(26)].map(b => ABC[b & 31]).join('').match(/.{1,5}/g).join('-');
  const codeKey = async code => aesKey(await hkdf(enc.encode(code.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '')), 'recovery'));

  globalThis.diaryCrypto = {
    stretch, newCode, codeKey, newMaster: () => random(32),
    wrap: async (key, master, uid) => b64(await lock(key, master, 'vault:' + uid)),
    unwrap: async (key, text, uid) => unlock(key, unb64(text), 'vault:' + uid),
    async keys(master) {
      return { aes: await aesKey(await hkdf(master, 'contents')), mac: await S.importKey('raw', await hkdf(master, 'names'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']) };
    },
    name: async (keys, text) => hex(new Uint8Array(await S.sign('HMAC', keys.mac, enc.encode(text)))),
    // Padded to blocks of 64 bytes, so the length does not give away a short answer such as a mood.
    async sealText(keys, value, label) {
      const plain = enc.encode(JSON.stringify(value)), padded = new Uint8Array(Math.ceil(plain.length / 64) * 64).fill(32);
      padded.set(plain); return b64(await lock(keys.aes, padded, label));
    },
    openText: async (keys, text, label) => JSON.parse(dec.decode(await unlock(keys.aes, unb64(text), label))),
    sealBytes: (keys, bytes, label) => lock(keys.aes, bytes, label),
    openBytes: (keys, bytes, label) => unlock(keys.aes, bytes, label)
  };
})();