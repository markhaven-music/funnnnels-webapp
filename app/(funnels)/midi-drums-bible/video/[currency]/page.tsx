import Landing from "../../[currency]/Landing";
import { testNow } from "@/app/free/bible/launch";
import { LastDayVideo } from "../LastDayVideo";

export { generateStaticParams, metadata } from "../../[currency]/Landing";
export const revalidate = 60;

export default function VideoPage({ params }: { params: Promise<{ currency: string }> }) {
  return <Landing params={params} video={<LastDayVideo now={testNow()} />} />;
}
