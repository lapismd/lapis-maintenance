import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { mirrorPath } from "./mirror.mjs";

export async function snapshot(source, destination) {
  const live = new DatabaseSync(source, { readOnly: true });
  try {
    await backup(live, destination);
  } finally {
    live.close();
  }
  const copy = new DatabaseSync(destination, { readOnly: true });
  try {
    if (copy.prepare("PRAGMA quick_check").get().quick_check !== "ok") {
      throw new Error("Snapshot integrity check failed");
    }
  } finally {
    copy.close();
  }
}

function command(name, args) {
  const completed = spawnSync(name, args, {
    encoding: "utf8",
    timeout: 300_000,
  });
  if (completed.status !== 0)
    throw new Error(name + " backup operation failed");
  return completed.stdout;
}

export async function backupDay({
  source = mirrorPath,
  remote,
  recipient,
  extraRecipient = process.env.LAPIS_BACKUP_EXTRA_RECIPIENT ?? "",
  day = new Date().toISOString().slice(0, 10),
  run = command,
}) {
  if (
    !/^lapis:[a-z0-9][a-z0-9-]+\/autocraft$/.test(remote ?? "") ||
    !/^age1[a-z0-9]+$/.test(recipient ?? "") ||
    (extraRecipient && !/^age1[a-z0-9]+$/.test(extraRecipient))
  ) {
    throw new Error(
      "A dedicated rclone S3 destination and age recipient are required",
    );
  }
  const list = () =>
    run("rclone", ["lsf", "--files-only", remote])
      .split("\n")
      .filter((file) => /^mirror-\d{4}-\d{2}-\d{2}\.sqlite\.age$/.test(file))
      .sort()
      .reverse();
  const object = "mirror-" + day + ".sqlite.age";
  let objects = list();
  if (!objects.includes(object)) {
    const temp = mkdtempSync(join(tmpdir(), "lapis-autocraft-backup-"));
    try {
      const plain = join(temp, "snapshot.sqlite");
      const encrypted = join(temp, object);
      await snapshot(source, plain);
      const recipients = [
        ...new Set([recipient, extraRecipient].filter(Boolean)),
      ];
      run("age", [
        ...recipients.flatMap((value) => ["--recipient", value]),
        "--output",
        encrypted,
        plain,
      ]);
      run("rclone", [
        "copyto",
        encrypted,
        remote + "/" + object,
        "--immutable",
      ]);
    } finally {
      rmSync(temp, { recursive: true });
    }
    objects = list();
  }
  if (!objects.includes(object)) throw new Error("Uploaded backup is missing");
  for (const old of objects.slice(7))
    run("rclone", ["deletefile", remote + "/" + old]);
}
