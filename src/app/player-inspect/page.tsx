import { getCovers } from "../player/covers";
import Inspector from "./Inspector";

export const metadata = {
  title: "Turntable 3D Inspector",
};

export default async function Page() {
  return <Inspector covers={await getCovers()} />;
}
