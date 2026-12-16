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
      {finish === "holo" || finish === "celestial" ? (
        <span className="finish-overlay__foil" />
      ) : null}
      {finish === "celestial" ? <span className="finish-overlay__aurora" /> : null}
      {finish === "celestial" ? <span className="finish-overlay__ornament" /> : null}
      {finish === "holo" ||
      finish === "gilded" ||
      finish === "celestial" ? (
        <span className="finish-overlay__sparkle" />
      ) : null}
      <span className="finish-overlay__shine" />
      <span className="finish-overlay__shade" />
      <span className="finish-overlay__glare" />
    </div>
  );
}
