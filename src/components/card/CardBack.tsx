import { ShieldCheck } from "lucide-react";

import { getEditionLabel } from "@/lib/card";
import { formatCardDate } from "@/lib/utils";
import type { CardWithArtwork } from "@/types/game";

interface CardBackProps {
  card: CardWithArtwork;
}

export function CardBack({ card }: CardBackProps) {
  const { artwork } = card;

  return (
    <div className="tc-back">
      <header className="tc-back__header">
        <span className="tc-kicker">Curator&apos;s Placard</span>
        <span className="tc-back__edition">{getEditionLabel(card)}</span>
      </header>

      <div className="tc-back__titleblock">
        <h3 className="tc-title tc-title--back">{artwork.title}</h3>
        <p className="tc-artist">{artwork.artist}</p>
        <p
          className="tc-facts"
          title={`${artwork.dateLabel} · ${artwork.medium} · ${artwork.movement}`}
        >
          <span>{artwork.dateLabel}</span>
          {" · "}
          <span>{artwork.medium}</span>
          {" · "}
          <span>{artwork.movement}</span>
        </p>
      </div>

      <div className="tc-back__bottom">
        <p className="tc-back__fact">{artwork.funFact}</p>

        <div className="tc-provenance">
          <div className="tc-provenance__copy">
            <p className="tc-label">Provenance</p>
            <p className="tc-provenance__owner">
              Captured by <strong>@{card.originalCapturerHandle}</strong>
            </p>
            <p className="tc-provenance__meta">
              {artwork.museumName} · {formatCardDate(card.capturedAt)}
            </p>
          </div>
          {card.isVerifiedVisit ? (
            <div className="tc-seal" role="img" aria-label="Verified Visit">
              <ShieldCheck
                className="tc-seal__icon"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <span className="tc-seal__text">
                Verified
                <br />
                Visit
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
