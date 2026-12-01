import type { ReactNode } from "react";
import { noIndexMetadata } from "@/lib/seo";

export const metadata = {
  title: "Aula",
  ...noIndexMetadata,
};

export default function AulaLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
