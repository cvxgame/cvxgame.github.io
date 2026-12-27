/* Доступ учителей. Открытый ключ проверяет код. Закрытый ключ владельца в этот файл не входит. */
window.ACCESS = {
  publicKey: {
    kty: "EC",
    crv: "P-256",
    x: "GlG3f7303kRErGRnybAqwAHFmOKmAiM6JYAGFPKjOLw",
    y: "bKuYksa13h3y9b1IZx3jXTLxeXbAFIZBWiBgXmheSTs"
  },
  revoked: []
};

(function () {
  "use strict";

  const ACCESS_KEY = "gbs-teacher-access";
  const OWNER_KEY = "gbs-owner-key";
  const ISSUED_KEY = "gbs-issued-codes";

  function b64url(bytes) {
    let text = "";
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i++) text += String.fromCharCode(arr[i]);
    return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function fromB64url(text) {
    const padded = String(text || "").replace(/-/g, "+").replace(/_/g, "/");
    const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
    const raw = atob(padded + pad);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  function cleanName(name) {
    return String(name || "").replace(/\s+/g, " ").trim().slice(0, 40);
  }

  function newId() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    let id = "";
    for (let i = 0; i < bytes.length; i++) id += alphabet[bytes[i] % alphabet.length];
    return id;
  }

  async function publicCryptoKey() {
    return crypto.subtle.importKey(
      "jwk",
      window.ACCESS.publicKey,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"]
    );
  }

  async function privateCryptoKey(ownerSecret) {
    const jwk = Object.assign({}, window.ACCESS.publicKey, {
      d: String(ownerSecret || "").trim(),
      key_ops: ["sign"]
    });
    return crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["sign"]
    );
  }

  async function readCode(code) {
    const parts = String(code || "").trim().split(".");
    if (parts.length !== 3 || parts[0] !== "GBS1") return null;
    let payload;
    try {
      payload = JSON.parse(new TextDecoder().decode(fromB64url(parts[1])));
    } catch (e) {
      return null;
    }
    if (!payload || !cleanName(payload.n) || !payload.i) return null;
    if ((window.ACCESS.revoked || []).indexOf(payload.i) !== -1) return null;
    const key = await publicCryptoKey();
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      fromB64url(parts[2]),
      new TextEncoder().encode(parts[1])
    );
    if (!ok) return null;
    return { name: cleanName(payload.n), id: String(payload.i), code: String(code).trim() };
  }

  async function issue(name, ownerSecret) {
    const teacher = cleanName(name);
    if (!teacher) throw new Error("Впишите имя учителя.");
    const key = await privateCryptoKey(ownerSecret);
    const payload = { n: teacher, i: newId() };
    const body = b64url(new TextEncoder().encode(JSON.stringify(payload)));
    const signature = await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      new TextEncoder().encode(body)
    );
    const code = "GBS1." + body + "." + b64url(signature);
    const checked = await readCode(code);
    if (!checked) throw new Error("Ключ владельца не подходит.");
    return checked;
  }

  async function ownerSecretWorks(ownerSecret) {
    try {
      const sample = await issue("Проверка", ownerSecret);
      return !!sample;
    } catch (e) {
      return false;
    }
  }

  function savedAccess() {
    return localStorage.getItem(ACCESS_KEY) || "";
  }

  function saveAccess(code) {
    localStorage.setItem(ACCESS_KEY, code);
  }

  function clearAccess() {
    localStorage.removeItem(ACCESS_KEY);
  }

  function savedOwner() {
    return localStorage.getItem(OWNER_KEY) || "";
  }

  function saveOwner(secret) {
    localStorage.setItem(OWNER_KEY, String(secret || "").trim());
  }

  function clearOwner() {
    localStorage.removeItem(OWNER_KEY);
  }

  function issued() {
    try {
      const raw = JSON.parse(localStorage.getItem(ISSUED_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (e) {
      return [];
    }
  }

  function rememberIssued(entry) {
    const list = issued().filter((item) => item.id !== entry.id);
    list.unshift({ name: entry.name, id: entry.id, code: entry.code });
    localStorage.setItem(ISSUED_KEY, JSON.stringify(list.slice(0, 40)));
  }

  window.TeacherAccess = {
    readCode,
    issue,
    ownerSecretWorks,
    savedAccess,
    saveAccess,
    clearAccess,
    savedOwner,
    saveOwner,
    clearOwner,
    issued,
    rememberIssued
  };
})();
