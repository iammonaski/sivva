import Link from "next/link";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col justify-center">
      <ErrorState
        variant="page"
        tone="warning"
        announce={false}
        title="Page not found"
        description="Check the address for a typo, or return to the homepage to find your way back."
        actions={
          <Button asChild>
            <Link href="/">Go to homepage</Link>
          </Button>
        }
      />
    </main>
  );
}
