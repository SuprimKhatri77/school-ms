import { Spinner } from "@/components/ui/spinner";

/*
 * Not at the app root on purpose: a root loading screen wraps every page in a
 * loading boundary, so the public site would start streaming (status 200)
 * before an unknown notice could answer 404.
 */
export default function Loading() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Spinner />
        Loading…
      </p>
    </div>
  );
}
