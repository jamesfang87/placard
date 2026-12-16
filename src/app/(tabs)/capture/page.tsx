import type { Metadata } from "next";

import { CaptureScreen } from "@/components/capture/CaptureScreen";

export const metadata: Metadata = {
  title: "Capture",
};

export default function CapturePage() {
  return <CaptureScreen />;
}
