"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useGame } from "@/components/providers/GameProvider";

declare global {
  interface Window {
    BarcodeDetector?: new (options?: {
      formats?: string[];
    }) => {
      detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>;
    };
  }
}

interface FriendQrModalProps {
  open: boolean;
  qrDataUrl: string | null;
  onClose: () => void;
  onScanned: (friendCode: string) => void;
}

const SCAN_INTERVAL_MS = 450;
const FRIEND_CODE_PATTERN = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;

function extractFriendCode(rawValue: string): string | null {
  const trimmed = rawValue.trim();

  if (FRIEND_CODE_PATTERN.test(trimmed.toUpperCase())) {
    return trimmed.toUpperCase();
  }

  try {
    const decoded: unknown = JSON.parse(trimmed);

    if (
      typeof decoded === "object" &&
      decoded !== null &&
      "code" in decoded &&
      typeof decoded.code === "string" &&
      FRIEND_CODE_PATTERN.test(decoded.code.toUpperCase())
    ) {
      return decoded.code.toUpperCase();
    }
  } catch (error) {
    console.warn("Scanned QR code was not a Placard code.", error);
  }

  return null;
}

export function FriendQrModal({
  open,
  qrDataUrl,
  onClose,
  onScanned,
}: FriendQrModalProps) {
  const { profile } = useGame();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const detectingRef = useRef(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  const stopCamera = (): void => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const handleClose = (): void => {
    stopCamera();
    setIsScanning(false);
    setScanMessage(null);
    onClose();
  };

  const startScanning = async (): Promise<void> => {
    setScanMessage(null);

    if (!window.BarcodeDetector || !navigator.mediaDevices?.getUserMedia) {
      setScanMessage(
        "QR scanning is not supported in this browser. Ask for their friend code instead.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setIsScanning(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      timerRef.current = window.setInterval(() => {
        const video = videoRef.current;

        if (!video || detectingRef.current || video.readyState < 2) {
          return;
        }

        detectingRef.current = true;

        void detector
          .detect(video)
          .then((codes) => {
            const rawValue = codes[0]?.rawValue;

            if (!rawValue) {
              return;
            }

            const friendCode = extractFriendCode(rawValue);

            if (!friendCode) {
              setScanMessage("That QR code is not a Placard friend code.");
              return;
            }

            stopCamera();
            setIsScanning(false);
            onScanned(friendCode);
          })
          .catch((error: unknown) => {
            console.warn("QR detection failed:", error);
          })
          .finally(() => {
            detectingRef.current = false;
          });
      }, SCAN_INTERVAL_MS);
    } catch (error) {
      console.warn("Camera access for QR scanning failed.", error);
      stopCamera();
      setIsScanning(false);
      setScanMessage("Camera access is needed to scan a QR code.");
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      eyebrow="Friends"
      title="Friend QR code"
      className="max-w-md"
    >
      <div className="px-6 pb-6 text-center sm:px-7 sm:pb-7">
        {isScanning ? (
          <div>
            <div className="overflow-hidden rounded-xl border border-line bg-black">
              <video
                ref={videoRef}
                muted
                playsInline
                aria-label="QR scanner camera preview"
                className="aspect-square w-full object-cover"
              />
            </div>
            <Button
              size="md"
              variant="outline"
              className="mt-4 w-full"
              onClick={() => {
                stopCamera();
                setIsScanning(false);
              }}
            >
              Stop camera
            </Button>
          </div>
        ) : (
          <div>
            {qrDataUrl ? (
              <div className="mx-auto w-fit rounded-xl border border-line bg-white p-3">
                <Image
                  src={qrDataUrl}
                  alt="Your Placard friend QR code"
                  width={208}
                  height={208}
                  unoptimized
                />
              </div>
            ) : (
              <div className="mx-auto flex size-[232px] items-center justify-center rounded-xl border border-dashed border-line-strong text-xs text-muted">
                QR code unavailable
              </div>
            )}
            <p className="mt-4 font-mono text-sm tracking-[0.12em] text-ink">
              {profile.friendCode}
            </p>
            <p className="mt-1 text-xs text-muted">@{profile.username}</p>

            <Button
              size="md"
              className="mt-5 w-full"
              onClick={() => {
                void startScanning();
              }}
            >
              Scan a QR code
            </Button>
          </div>
        )}

        {scanMessage ? (
          <p
            role="alert"
            className="mt-3 rounded-lg bg-trade-soft px-3 py-2.5 text-left text-xs leading-relaxed text-trade"
          >
            {scanMessage}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
