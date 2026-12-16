import type { FinishType } from "@/types/game";

interface FinishOverlayProps {
  finish: FinishType;
}

export function FinishOverlay({ finish }: FinishOverlayProps) {
  const hasMetallicSheen = finish === "gilded" || finish === "holo";

  return (
    <div
      className={`finish-overlay finish-overlay--${finish}`}
      aria-hidden="true"
    >
      {finish === "textured" ? (
        <span className="finish-overlay__weave" />
      ) : null}
      {finish === "holo" ? <span className="finish-overlay__foil" /> : null}
      {hasMetallicSheen ? <span className="finish-overlay__shine" /> : null}
      {hasMetallicSheen ? <span className="finish-overlay__glare" /> : null}
    </div>
  );
}
