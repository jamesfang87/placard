import type { Metadata } from "next";

import { ProfileScreen } from "@/components/profile/ProfileScreen";

export const metadata: Metadata = {
  title: "Gallery Wall",
};

export default function ProfilePage() {
  return <ProfileScreen />;
}
