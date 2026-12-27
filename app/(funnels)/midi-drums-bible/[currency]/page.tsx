import Landing from "./Landing";

export { generateStaticParams, metadata } from "./Landing";
export const revalidate = 60;

export default function BiblePage({ params }: { params: Promise<{ currency: string }> }) {
  return <Landing params={params} />;
}
