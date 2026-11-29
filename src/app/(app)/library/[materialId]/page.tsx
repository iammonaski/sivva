import { Suspense } from "react";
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
    <div className="space-y-0">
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
