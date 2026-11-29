import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { MobileWorkspaceMenu } from "@/components/layout/workspace-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { MaterialWorkspace } from "@/features/materials/components/material-workspace";

async function Workspace({ params }: { params: Promise<{ materialId: string }> }) {
  const { materialId } = await params;
  return <MaterialWorkspace key={materialId} materialId={materialId} />;
}

export default function MaterialPage({ params }: { params: Promise<{ materialId: string }> }) {
  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="workspace-header flex items-center justify-between gap-3">
        <Link href="/library" className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-sm text-sm text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-0">
          <ArrowLeft className="size-4" aria-hidden="true" /> Library
        </Link>
        <MobileWorkspaceMenu />
      </header>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}><Workspace params={params} /></Suspense>
    </div>
  );
}
