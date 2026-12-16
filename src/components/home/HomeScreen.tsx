import { ActivityFeed } from "@/components/home/ActivityFeed";
import { DailyPackPanel } from "@/components/home/DailyPackPanel";
import { FeaturedCardStage } from "@/components/home/FeaturedCardStage";
import { HomeWishlistRadar } from "@/components/home/HomeWishlistRadar";
import { PageIntro } from "@/components/ui/PageIntro";

export function HomeScreen() {
  return (
    <div className="space-y-8 sm:space-y-10">
      <PageIntro title="Home" />

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <DailyPackPanel className="lg:col-span-7" />
        <FeaturedCardStage className="lg:col-span-5" />
      </div>

      <section
        aria-label="From your circle"
        className="grid overflow-hidden rounded-2xl border border-line bg-surface lg:grid-cols-12"
      >
        <ActivityFeed className="p-5 sm:p-6 lg:col-span-7 lg:border-r lg:border-line" />
        <HomeWishlistRadar className="border-t border-line p-5 sm:p-6 lg:col-span-5 lg:border-t-0" />
      </section>
    </div>
  );
}
