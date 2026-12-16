import type { ReactNode } from "react";

import { CardDetailModal } from "@/components/card/CardDetailModal";
import { PackOpeningModal } from "@/components/home/PackOpeningModal";
import { IntroTour } from "@/components/intro/IntroTour";
import { BottomNav } from "@/components/layout/BottomNav";
import { AuthGate } from "@/components/providers/AuthGate";
import { GameProvider } from "@/components/providers/GameProvider";
import { Toasts } from "@/components/ui/Toasts";

export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <GameProvider>
        <div className="flex min-h-dvh flex-col">
          <main
            id="main-content"
            className="mx-auto w-full max-w-[1180px] flex-1 px-5 pb-28 pt-[calc(env(safe-area-inset-top)+1.75rem)] sm:px-8 sm:pb-32 sm:pt-[calc(env(safe-area-inset-top)+2.25rem)] lg:px-10"
          >
            {children}
          </main>
        </div>
        <BottomNav />
        <CardDetailModal />
        <PackOpeningModal />
        <IntroTour />
        <Toasts />
      </GameProvider>
    </AuthGate>
  );
}
