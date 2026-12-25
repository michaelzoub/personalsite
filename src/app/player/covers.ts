import { readdir } from "node:fs/promises";
export async function getCovers() {
  const files = await readdir("public/music-covers");
  const covers = files
    .filter((file) => /\.(jpg|png|webp)$/i.test(file))
    .sort(
      (a, b) =>
        Number(b === "versions.jpg") - Number(a === "versions.jpg") ||
        a.localeCompare(b),
    )
    .map((file) => "/music-covers/" + encodeURIComponent(file));
  return ["/resort.webp", ...covers];
}
