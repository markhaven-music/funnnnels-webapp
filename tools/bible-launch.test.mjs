// Node 24, no credentials or network. Check the release manifest and launch handoff.
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { PACK_PARTS, PART_FILES, PART_NAMES, BIBLE_RELEASE } from "../app/(funnels)/midi-drums-bible/parts.ts";
import { LAUNCH, launchLink } from "../app/free/bible/launch.ts";
import { videos } from "../app/free/bible/[n]/videos.ts";

test("the list gets one hour and video 4 opens to the public at noon New York", () => {
  const opening = Date.parse(LAUNCH.open);
  assert.equal(opening - Date.parse(LAUNCH.early), 3600000);
  assert.equal(videos(opening - 1)[3].wistiaId, null);
  assert.ok(videos(opening)[3].wistiaId);
});

test("video and notify links preserve attribution without forwarding credentials", () => {
  const href = launchLink("/midi-drums-bible", {
    utm_source: "test", fbclid: "click", k: "private", email: "test@example.com", preview: "open",
  });
  assert.equal(href, "/midi-drums-bible?utm_source=test&fbclid=click");
});

test("every archive has one download, including both independent Club and Rave parts", () => {
  assert.deepEqual(PACK_PARTS.filter((k) => k.startsWith("vault-")), [
    "vault-1", "vault-2", "vault-3", "vault-4", "vault-4b", "vault-5",
  ]);
  assert.equal(PACK_PARTS.filter((k) => k.startsWith("previews-")).length, 5);
  assert.equal(new Set(Object.values(PART_FILES)).size, 11);
  for (const key of PACK_PARTS) {
    assert.ok(PART_NAMES[key]);
    assert.ok(PART_FILES[key].startsWith(BIBLE_RELEASE + "/"));
  }
  assert.match(PART_FILES["vault-4"], /4A - Club and Rave\.zip$/);
  assert.match(PART_FILES["vault-4b"], /4B - Club and Rave\.zip$/);
});
