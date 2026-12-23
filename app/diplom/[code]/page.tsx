import Diploma from "./Diploma";

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  return <Diploma code={(await params).code.toUpperCase()} />;
}
