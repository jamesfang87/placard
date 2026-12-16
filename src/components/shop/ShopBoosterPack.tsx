"use client";

import Image from "next/image";
import { useRef, type PointerEvent } from "react";

import {
  getPackTheme,
  packThemeStyle,
  type PackThemeStyle,
} from "@/components/shop/packThemes";
import type { Artwork, Collection } from "@/types/game";

interface ShopBoosterPackProps {
  pack: Collection;
  artworks: Artwork[];
}

const REST_TILT_X = -4;
const REST_TILT_Y = -13;

export function ShopBoosterPack({ pack, artworks }: ShopBoosterPackProps) {
  const theme = getPackTheme(pack.name);
  const packRef = useRef<HTMLDivElement>(null);
  const hero = artworks[0] ?? null;
  const secondary = artworks[1] ?? null;
  const style: PackThemeStyle = packThemeStyle(theme);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === "touch") {
      return;
    }

    const element = packRef.current;
    const scene = element?.parentElement;

    if (!element || !scene) {
      return;
    }

    const bounds = scene.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    const rotateY = (x - 0.5) * 26;
    const rotateX = (0.5 - y) * 18;

    element.style.setProperty("--pack-rx", `${rotateX.toFixed(2)}deg`);
    element.style.setProperty("--pack-ry", `${rotateY.toFixed(2)}deg`);
    element.style.setProperty("--pack-gx", `${(x * 100).toFixed(1)}%`);
    element.style.setProperty("--pack-gy", `${(y * 100).toFixed(1)}%`);
  };

  const handlePointerLeave = (): void => {
    const element = packRef.current;

    if (!element) {
      return;
    }

    element.style.setProperty("--pack-rx", `${REST_TILT_X}deg`);
    element.style.setProperty("--pack-ry", `${REST_TILT_Y}deg`);
    element.style.setProperty("--pack-gx", "28%");
    element.style.setProperty("--pack-gy", "6%");
  };

  return (
    <div
      className="shop-pack-scene"
      style={style}
      onDragStart={(event) => event.preventDefault()}
    >
      <span className="shop-pack-scene__shadow" aria-hidden="true" />
      <div
        ref={packRef}
        className="shop-pack"
        data-theme={theme.id}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <div className="shop-pack__crimp shop-pack__crimp--top" />
        <div className="shop-pack__body">
          <div className="shop-pack__pattern" aria-hidden="true" />
          <div className="shop-pack__face">
            <header className="shop-pack__header">
              <span className="shop-pack__brand">Placard</span>
              <span className="shop-pack__series">Focused Pack</span>
            </header>

            <div className="shop-pack__art">
              {hero ? (
                <Image
                  src={hero.officialImageUrl}
                  alt=""
                  fill
                  draggable={false}
                  sizes="(max-width: 640px) 44vw, 220px"
                  className="shop-pack__hero"
                />
              ) : null}
              <span className="shop-pack__art-shade" aria-hidden="true" />
              {secondary ? (
                <span className="shop-pack__seal" aria-hidden="true">
                  <Image
                    src={secondary.officialImageUrl}
                    alt=""
                    fill
                    draggable={false}
                    sizes="48px"
                  />
                </span>
              ) : null}
            </div>

            <div className="shop-pack__label">
              <h3 className="shop-pack__title">{pack.name}</h3>
              <p className="shop-pack__subtitle">Three works · CC0</p>
            </div>

            <footer className="shop-pack__footer">
              <span>Archive Edition</span>
              <span>The Met</span>
            </footer>
          </div>
          <div className="shop-pack__gloss" aria-hidden="true" />
        </div>
        <div className="shop-pack__crimp shop-pack__crimp--bottom" />
      </div>
    </div>
  );
}
