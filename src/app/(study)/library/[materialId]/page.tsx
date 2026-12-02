import { Suspense } from "react";
import { MaterialWorkspace } from "@/features/materials/components/material-workspace";
import { Skeleton } from "@/components/ui/skeleton";

async function Workspace({ params }: { params: Promise<{ materialId: string }> }) {
  const { materialId } = await params;
  return <MaterialWorkspace key={materialId} materialId={materialId} />;
}

export default function MaterialPage({ params }: { params: Promise<{ materialId: string }> }) {
  return (
    <Suspense
      fallback={
        <div
          className="mx-auto w-full max-w-3xl space-y-5 px-6 py-12"
          aria-busy="true"
          aria-label="Loading study workspace"
        >
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-44 w-full" />
        </div>
      }
    >
      <Workspace params={params} />
    </Suspense>
  );
}
