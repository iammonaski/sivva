import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { WorkspaceHeader } from "@/components/layout/workspace-header";
import { Skeleton } from "@/components/ui/skeleton";
import { MaterialWorkspace } from "@/features/materials/components/material-workspace";

async function Workspace({ params }: { params: Promise<{ materialId: string }> }) {
  const { materialId } = await params;
  return <MaterialWorkspace key={materialId} materialId={materialId} />;
}

export default function MaterialPage({
  params,
}: {
  params: Promise<{ materialId: string }>;
}) {
  return (
    <div data-material-workspace className="grid min-w-0 gap-4 sm:gap-5">
      <WorkspaceHeader>
        <Link
          href="/library"
          className="inline-flex min-h-11 items-center gap-2 rounded-md hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:min-h-9"
          aria-label="Back to Library"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Library
        </Link>
      </WorkspaceHeader>
      <Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        }
      >
        <Workspace params={params} />
      </Suspense>
    </div>
  );
}
