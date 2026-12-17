import { AreaLayout } from "@/components/layout/area-layout";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AreaLayout area="account">{children}</AreaLayout>;
}
