import { MatchDetail } from "@/components/broadcast/MatchDetail";
import { ClientOnly } from "@/components/util/ClientOnly";

export default async function MatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ClientOnly fallback={<div className="fixed inset-0 bg-base" />}>
      <MatchDetail id={id} />
    </ClientOnly>
  );
}
