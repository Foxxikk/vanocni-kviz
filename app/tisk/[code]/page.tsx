import Print from "./Print";

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  return <Print code={(await params).code.toUpperCase()} />;
}
