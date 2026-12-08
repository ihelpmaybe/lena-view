#!/usr/bin/env node
/**
 * One-shot queue hygiene: archive stale `done` findings, then persist queue.
 * Also runs automatically on every queue write (see queue-lib writeQueueUnlocked).
 */
import {
  DONE_ARCHIVE_DAYS,
  archiveDoneQueueItems,
  readQueue,
  writeQueue,
} from "./queue-lib.mjs";

function main() {
  const q = readQueue();
  const before = q.items.filter((i) => i.status === "done").length;
  const { archived, shardPath } = archiveDoneQueueItems(q);
  writeQueue(q);
  const after = q.items.filter((i) => i.status === "done").length;
  console.log(
    `queue-archive: days=${DONE_ARCHIVE_DAYS} done before=${before} after=${after} archived=${archived}` +
      (shardPath ? ` → ${shardPath}` : ""),
  );
  process.exit(0);
}

main();