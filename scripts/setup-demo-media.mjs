import { readFile, mkdir, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, join } from "node:path";
const files = {
  "stage-teaser-a.mp4":
    "f17194d167e0c2883efd923584542a4313d4aff36fa6dd3fe5f4c58ccfc8e096",
  "stage-teaser-b-titlecard.mp4":
    "92dc633c63214baa9b69779a8ea6e628c7c2bb4c5ff2454d3e2062c688dd5251",
};
const source = process.argv[2];
if (!source)
  throw new Error(
    "Usage: npm run demo:media -- /path/to/authorized-originals (see docs/DEMO_MEDIA.md)",
  );
for (const [name, expected] of Object.entries(files)) {
  const actual = createHash("sha256")
    .update(await readFile(join(resolve(source), name)))
    .digest("hex");
  if (actual !== expected)
    throw new Error(
      `${name}: original media checksum mismatch; nothing copied.`,
    );
}
const target = resolve("public/demo-media");
await mkdir(target, { recursive: true });
for (const name of Object.keys(files))
  await copyFile(join(resolve(source), name), join(target, name));
console.log(
  "Two exact original clips installed locally. This does not grant distribution rights. Keep them out of Git.",
);
