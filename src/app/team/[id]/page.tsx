import { TeamProfile } from "@/components/broadcast/TeamProfile";
import { ClientOnly } from "@/components/util/ClientOnly";

export default async function TeamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ClientOnly fallback={<div className="fixed inset-0 bg-base" />}>
      <TeamProfile id={id} />
    </ClientOnly>
  );
}
