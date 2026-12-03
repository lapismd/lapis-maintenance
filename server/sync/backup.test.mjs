import { setRepositories } from "./github.mjs";
setRepositories(["lapismd/lapis-maintenance", "lapismd/lapis-server"]);
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { backupDay, snapshot } from "./backup.mjs";
import { openMirror, publish, readState } from "./mirror.mjs";

test("live SQLite backup can be restored separately and remote retention is idempotent", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "autocraft-backup-test-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const source = join(dir, "live.sqlite");
  const db = openMirror(source);
  t.after(() => db.close());
  const now = Date.now();
  publish(db, "lapismd/lapis-maintenance", [{ number: 3, state: "OPEN" }], now);
  publish(db, "lapismd/lapis-server", [{ number: 3, state: "OPEN" }], now);
  const output = join(dir, "restored.sqlite");
  await snapshot(source, output);
  const restored = openMirror(output);
  assert.deepEqual(
    readState(restored).rows.map(({ repository, number }) => [
      repository,
      number,
    ]),
    [
      ["lapismd/lapis-maintenance", 3],
      ["lapismd/lapis-server", 3],
    ],
  );
  restored.close();

  const files = new Set(
    Array.from(
      { length: 7 },
      (_, i) => "mirror-2026-11-0" + (i + 1) + ".sqlite.age",
    ),
  );
  let encrypted = false;
  let uploads = 0;
  const run = (program, args) => {
    if (program === "age") {
      encrypted = true;
      return "";
    }
    if (args[0] === "lsf") return [...files].join("\n");
    if (args[0] === "copyto") {
      assert.equal(encrypted, true);
      assert.match(args[1], /\.sqlite\.age$/);
      assert.ok(args.includes("--immutable"));
      files.add(args[2].split("/").at(-1));
      uploads++;
    }
    if (args[0] === "deletefile") files.delete(args[1].split("/").at(-1));
    return "";
  };
  const options = {
    source,
    remote: "lapis:pilot-bucket/autocraft",
    recipient: "age1fixture",
    day: "2026-11-22",
    run,
  };
  await backupDay(options);
  await backupDay(options);
  assert.equal(uploads, 1);
  assert.equal(files.size, 7);
  assert.equal(files.has("mirror-2026-11-01.sqlite.age"), false);
});

test("additional recovery recipients preserve the existing backup recipient", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "maintenance-recovery-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const source = join(dir, "mirror.sqlite");
  openMirror(source).close();
  let uploaded = false;
  const object = "mirror-2026-12-03.sqlite.age";
  const run = (name, args) => {
    if (name === "age") {
      const recipients = args.flatMap((value, index) =>
        value === "--recipient" ? [args[index + 1]] : [],
      );
      assert.deepEqual(recipients, ["age1existing", "age1recovery"]);
    } else if (args[0] === "lsf") return uploaded ? object : "";
    else if (args[0] === "copyto") uploaded = true;
    else assert.fail("Unexpected backup operation");
    return "";
  };
  await backupDay({
    source,
    remote: "lapis:pilot-bucket/autocraft",
    recipient: "age1existing",
    extraRecipient: "age1recovery",
    day: "2026-12-03",
    run,
  });
  assert.equal(uploaded, true);
});
