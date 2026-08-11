import { Suspense } from "react";
import { auth } from "@/auth/marketplace";
import { MessagesView } from "@/ui/MessagesView";
import { getCompanySummary } from "@/server/account-type";
import { TrustBridgeLoader } from "@/ui/primitives";

export default async function MessagesPage() {
  const session = await auth();
  if (!session?.user.companyId) return <p className="p-6 text-sm">Sign in to view messages.</p>;
  const summary = await getCompanySummary(session.user.companyId);
  return (
    <Suspense fallback={<TrustBridgeLoader />}>
      <MessagesView myCompanyId={session.user.companyId} isBuyer={summary?.accountType === "buyer"} />
    </Suspense>
  );
}
