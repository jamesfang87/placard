import type { FinishType } from "@/types/game";

interface FinishOverlayProps {
  finish: FinishType;
}

export function FinishOverlay({ finish }: FinishOverlayProps) {
  return (
    <div
      className={`finish-overlay finish-overlay--${finish}`}
      aria-hidden="true"
    >
      {finish === "textured" ? (
        <span className="finish-overlay__weave" />
      ) : null}
      {finish === "holo" ? <span className="finish-overlay__foil" /> : null}
      {finish === "holo" || finish === "gilded" ? (
        <span className="finish-overlay__sparkle" />
      ) : null}
      <span className="finish-overlay__shine" />
      <span className="finish-overlay__shade" />
      <span className="finish-overlay__glare" />
    </div>
  );
}
