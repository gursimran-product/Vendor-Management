import { Suspense } from "react";
import { auth } from "@/auth/marketplace";
import { MessagesView } from "@/ui/MessagesView";

export default async function MessagesPage() {
  const session = await auth();
  if (!session?.user.companyId) return <p className="p-6 text-sm">Sign in to view messages.</p>;
  return (
    <Suspense fallback={<p className="p-6 text-sm">Loading…</p>}>
      <MessagesView myCompanyId={session.user.companyId} />
    </Suspense>
  );
}
