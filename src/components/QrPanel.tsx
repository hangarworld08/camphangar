"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

export function QrPanel() {
  const [url, setUrl] = useState("");
  useEffect(() => {
    setUrl(window.location.origin);
  }, []);

  if (!url) return null;

  return (
    <div className="card flex items-center gap-4 p-4">
      <div className="bg-white p-2 rounded-lg shrink-0">
        <QRCodeSVG value={url} size={96} />
      </div>
      <div className="text-sm">
        <p className="font-display text-base gold-text">Acompanhe pelo celular</p>
        <p className="text-text-dim">Aponte a câmera e veja os grupos e os jogos ao vivo em tempo real.</p>
      </div>
    </div>
  );
}
