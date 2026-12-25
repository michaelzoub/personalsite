// node scripts/prepare-record.mjs "/path/to/album" resort
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const [folder, id] = process.argv.slice(2);
if (!folder || !id || !/^[a-z0-9-]+$/.test(id))
  throw Error("Expected album directory and lowercase slug");
const output = join("public/player-audio", id);
const files = readdirSync(folder)
  .filter((name) => /\.(flac|mp3)$/i.test(name))
  .sort();
if (!files.length) throw Error("No FLAC or MP3 files found");
mkdirSync(output, { recursive: true });
await sharp(join(folder, "cover.jpg"))
  .resize(768, 768)
  .webp({ quality: 85 })
  .toFile("public/" + id + ".webp");
const tracks = files.map((file, i) => {
  const input = join(folder, file);
  const { format } = JSON.parse(
    execFileSync(
      "ffprobe",
      ["-v", "error", "-show_format", "-of", "json", input],
      { encoding: "utf8" },
    ),
  );
  const title = format.tags?.TITLE ?? format.tags?.title ?? file.slice(0, -5);
  const name = String(i + 1).padStart(2, "0") + ".mp3";
  if (/\.mp3$/i.test(file)) copyFileSync(input, join(output, name));
  else execFileSync("ffmpeg", [
    "-v",
    "error",
    "-nostdin",
    "-y",
    "-i",
    input,
    "-map",
    "0:a:0",
    "-map_metadata",
    "-1",
    "-c:a",
    "libmp3lame",
    "-b:a",
    "160k",
    join(output, name),
  ]);
  return {
    title: title.normalize(),
    file: id + "/" + name,
    duration: Number(format.duration),
  };
});
writeFileSync(
  "src/app/player/" + id + ".json",
  JSON.stringify(tracks, null, 2) + "\n",
);
