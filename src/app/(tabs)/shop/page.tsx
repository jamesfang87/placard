import type { Metadata } from "next";

import { PackShopScreen } from "@/components/shop/PackShopScreen";

export const metadata: Metadata = {
  title: "Pack Shop",
};

export default function ShopPage() {
  return <PackShopScreen />;
}
