import { FeaturedMatch } from "@/components/broadcast/FeaturedMatch";
import { ClientOnly } from "@/components/util/ClientOnly";

export const metadata = {
  title: "Match Centre — England vs Norway (Live)",
};

/** /featured — live England vs Norway + upcoming Argentina vs Switzerland. */
export default function FeaturedPage() {
  return (
    <ClientOnly fallback={<div className="fixed inset-0 bg-base" />}>
      <FeaturedMatch />
    </ClientOnly>
  );
}
