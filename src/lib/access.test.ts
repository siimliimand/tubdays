import { beforeAll, describe, expect, it } from "vitest";
import { verifyAccessJwt, type FetchKeys } from "./access";

const config = { teamDomain: "team.cloudflareaccess.com", audience: "aud-1" };
const now = Date.UTC(2026, 11, 26);
const claims = {
  iss: "https://team.cloudflareaccess.com",
  aud: ["aud-1"],
  exp: now / 1000 + 600,
  email: "owner@example.com",
};
const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };

let privateKey: CryptoKey;
let fetchKeys: FetchKeys;

const encode = (data: string | ArrayBuffer) => Buffer.from(data as ArrayBuffer).toString("base64url");

async function sign(payload: object, header: object = { alg: "RS256", kid: "k1" }) {
  const body = `${encode(JSON.stringify(header) as never)}.${encode(JSON.stringify(payload) as never)}`;
  const signature = await crypto.subtle.sign(algorithm, privateKey, new TextEncoder().encode(body));
  return `${body}.${encode(signature)}`;
}

const verify = (token: string | null) => verifyAccessJwt(token, config, { fetchKeys, now });

beforeAll(async () => {
  const pair = await crypto.subtle.generateKey(
    { ...algorithm, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
    true,
    ["sign", "verify"],
  );
  privateKey = pair.privateKey;
  const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
  fetchKeys = async () => [jwk];
});

describe("verifyAccessJwt", () => {
  it("accepts a valid token", async () => {
    expect(await verify(await sign(claims))).toEqual({ email: "owner@example.com" });
  });

  it.each([
    ["another application", { aud: ["aud-2"] }],
    ["another team", { iss: "https://other.cloudflareaccess.com" }],
    ["an expired token", { exp: now / 1000 }],
    ["a token from the future", { nbf: now / 1000 + 120 }],
    ["a token without an email", { email: undefined }],
  ])("rejects %s", async (_name, change) => {
    expect(await verify(await sign({ ...claims, ...change }))).toBeNull();
  });

  it("rejects a changed payload, an unknown key and an unsigned token", async () => {
    const [header, , signature] = (await sign(claims)).split(".");
    const forged = encode(JSON.stringify({ ...claims, email: "x@example.com" }) as never);
    expect(await verify(`${header}.${forged}.${signature}`)).toBeNull();
    expect(await verify(await sign(claims, { alg: "RS256", kid: "k2" }))).toBeNull();
    expect(await verify(await sign(claims, { alg: "none", kid: "k1" }))).toBeNull();
  });

  it("rejects missing or malformed input and unreachable certs", async () => {
    expect(await verify(null)).toBeNull();
    expect(await verify("not-a-jwt")).toBeNull();
    const failing: FetchKeys = async () => {
      throw new Error("offline");
    };
    expect(await verifyAccessJwt(await sign(claims), config, { fetchKeys: failing, now })).toBeNull();
  });
});
