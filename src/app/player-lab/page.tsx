import { getCovers } from "../player/covers";
import Lab from "./Lab";
export const metadata = { title: "Player lab" };
export default async function Page() {
  return <Lab covers={await getCovers()} />;
}
