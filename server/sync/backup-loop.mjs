import { setTimeout as sleep } from "node:timers/promises";
import { backupDay } from "./backup.mjs";

let lastDay;
for (;;) {
  const day = new Date().toISOString().slice(0, 10);
  if (day !== lastDay) {
    try {
      await backupDay({
        day,
        remote: process.env.LAPIS_BACKUP_REMOTE,
        recipient: process.env.LAPIS_BACKUP_RECIPIENT,
      });
      lastDay = day;
      console.info("Encrypted SQLite snapshot verified off-host");
    } catch {
      console.warn("Off-host backup failed; retrying in 15 minutes");
    }
  }
  await sleep(900_000);
}
