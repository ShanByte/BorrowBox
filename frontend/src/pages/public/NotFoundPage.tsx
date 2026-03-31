import { Compass } from "lucide-react";
import { Link } from "react-router-dom";

import { EmptyState } from "../../components/ui/EmptyState";
import { Button } from "../../components/ui/Button";
import { usePageMeta } from "../../hooks/usePageMeta";

export function NotFoundPage() {
  usePageMeta({
    title: "Page not found",
    description: "The BorrowBox page you requested could not be found.",
    noIndex: true
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <EmptyState
        icon={<Compass className="h-6 w-6" />}
        title="This BorrowBox page could not be found."
        description="Try heading back to the marketplace, signing in, or opening the homepage to continue."
        action={
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link to="/">
              <Button>Back to homepage</Button>
            </Link>
            <Link to="/tools">
              <Button variant="outline">Browse tools</Button>
            </Link>
          </div>
        }
      />
    </div>
  );
}
