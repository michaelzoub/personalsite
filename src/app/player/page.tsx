import { getCovers } from "./covers";
import Player from "./Player";

export const metadata = { title: "Record player" };

export default async function Page() {
  return <Player covers={await getCovers()} />;
}
