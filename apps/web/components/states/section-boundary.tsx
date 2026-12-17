"use client";

import { useRouter } from "next/navigation";
import { Component, type ReactNode, startTransition } from "react";
import { ErrorState } from "./error-state";

type Props = {
  /** What the section shows, for the message: "Couldn't load <what>". */
  what: string;
  children: ReactNode;
};

/**
 * Keeps a failed section from taking the whole page down: it shows an error
 * with a retry in the section's place, and the rest of the page stays usable.
 * Pair it with <Suspense> and a skeleton for the loading state.
 */
export function SectionBoundary({ what, children }: Props) {
  const router = useRouter();
  return (
    <Boundary
      what={what}
      retry={(reset) =>
        // Fetch the section again on the server, then show it.
        startTransition(() => {
          router.refresh();
          reset();
        })
      }
    >
      {children}
    </Boundary>
  );
}

class Boundary extends Component<
  Props & { retry: (reset: () => void) => void },
  { error: unknown }
> {
  state: { error: unknown } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (error) {
      // redirect() and notFound() work by throwing; let Next handle them.
      if (isNextNavigationError(error)) throw error;
      return (
        <ErrorState
          title={`Couldn't load ${this.props.what}`}
          onRetry={() => this.props.retry(this.reset)}
        />
      );
    }
    return this.props.children;
  }
}

function isNextNavigationError(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return (
    typeof digest === "string" &&
    (digest.startsWith("NEXT_REDIRECT") ||
      digest.startsWith("NEXT_HTTP_ERROR_FALLBACK"))
  );
}
