import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { GithubUser } from "../src/github/models";

export const random = () => randomBytes(32).toString("base64url");
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function equal(a: string, b: string) {
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export interface AuthSession {
  id: string;
  user: GithubUser;
  token: string;
  csrf: string;
  partition: string;
}
export class AuthStore {
  readonly db: DatabaseSync;
  private key: Buffer;
  constructor(path: string, secret: string) {
    if (secret.length < 32)
      throw new Error("A session key of at least 32 characters is required.");
    if (path !== ":memory:")
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.key = createHash("sha256").update(secret).digest();
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS oauth_states(id TEXT PRIMARY KEY,verifier TEXT NOT NULL,return_to TEXT NOT NULL,created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,identity TEXT NOT NULL,token TEXT NOT NULL,csrf TEXT NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL);`);
  }
  seal(value: string, aad: string) {
    const iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", this.key, iv);
    cipher.setAAD(Buffer.from(aad));
    return Buffer.concat([
      iv,
      cipher.update(value, "utf8"),
      cipher.final(),
      cipher.getAuthTag(),
    ]).toString("base64url");
  }
  open(value: string, aad: string) {
    const raw = Buffer.from(value, "base64url"),
      cipher = createDecipheriv("aes-256-gcm", this.key, raw.subarray(0, 12));
    cipher.setAAD(Buffer.from(aad));
    cipher.setAuthTag(raw.subarray(-16));
    return Buffer.concat([
      cipher.update(raw.subarray(12, -16)),
      cipher.final(),
    ]).toString("utf8");
  }
  state(returnTo: string, now = Date.now()) {
    const state = random(),
      verifier = random(),
      id = hash(state);
    this.db
      .prepare("DELETE FROM oauth_states WHERE created<?")
      .run(now - 600_000);
    this.db
      .prepare("INSERT INTO oauth_states VALUES (?,?,?,?)")
      .run(id, this.seal(verifier, id), returnTo, now);
    return {
      state,
      challenge: createHash("sha256").update(verifier).digest("base64url"),
    };
  }
  consume(state: string, now = Date.now()) {
    const id = hash(state),
      row = this.db
        .prepare("DELETE FROM oauth_states WHERE id=? RETURNING *")
        .get(id);
    if (
      !row ||
      Number(row.created) < now - 600_000 ||
      Number(row.created) > now
    )
      return;
    return {
      verifier: this.open(String(row.verifier), id),
      returnTo: String(row.return_to),
    };
  }
  create(user: GithubUser, token: string, now = Date.now()) {
    const cookie = random(),
      id = hash(cookie),
      csrf = random();
    this.db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
    this.db
      .prepare("INSERT INTO sessions VALUES (?,?,?,?,?,?)")
      .run(
        id,
        JSON.stringify(user),
        this.seal(token, id),
        csrf,
        now,
        now + 7 * 86_400_000,
      );
    return cookie;
  }
  session(
    cookie: string | undefined,
    now = Date.now(),
  ): AuthSession | undefined {
    if (!cookie || cookie.length > 100) return;
    const id = hash(cookie),
      row = this.db
        .prepare("SELECT * FROM sessions WHERE id=? AND expires>?")
        .get(id, now);
    if (!row) return;
    return this.decode(row);
  }
  private decode(row: Record<string, unknown>): AuthSession | undefined {
    const id = String(row.id);
    try {
      return {
        id,
        user: JSON.parse(String(row.identity)),
        token: this.open(String(row.token), id),
        csrf: String(row.csrf),
        partition: hash(
          this.key.toString("hex") + ":" + JSON.parse(String(row.identity)).id,
        ),
      };
    } catch {
      this.delete(id);
      return;
    }
  }
  delete(id: string) {
    this.db.prepare("DELETE FROM sessions WHERE id=?").run(id);
  }
  activeSessions(now = Date.now()) {
    this.db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
    const accounts = new Map<string, AuthSession>();
    for (const row of this.db
      .prepare("SELECT * FROM sessions ORDER BY created DESC LIMIT 64")
      .all()) {
      const session = this.decode(row);
      if (session && !accounts.has(session.partition))
        accounts.set(session.partition, session);
    }
    return [...accounts.values()];
  }
  hasSession(id: string) {
    return Boolean(
      this.db
        .prepare("SELECT 1 FROM sessions WHERE id=? AND expires>?")
        .get(id, Date.now()),
    );
  }
  close() {
    this.db.close();
    this.key.fill(0);
  }
}
