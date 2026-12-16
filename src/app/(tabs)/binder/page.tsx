import type { Metadata } from "next";

import { BinderScreen } from "@/components/binder/BinderScreen";

export const metadata: Metadata = {
  title: "Binder",
};

export default function BinderPage() {
  return <BinderScreen />;
}
