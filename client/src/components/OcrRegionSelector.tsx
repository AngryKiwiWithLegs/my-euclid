/**
 * Euclid Archive: page-level visual review component.
 * Keeps the original visible and selection borders restrained, and lets OCR text be adopted only by explicit human action.
 */
import {
  MousePointer2,
  RotateCcw,
  ScanLine,
  TextCursorInput,
} from "lucide-react";
import { useState } from "react";
import "./OcrRegionSelector.css";

type Point = { x: number; y: number };

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

function fromPoints(start: Point, end: Point): MyEuclidNormalizedRect {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  return {
    x,
    y,
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

export function OcrRegionSelector({
  preview,
  regions,
  isBusy,
  onRecognize,
  onUseText,
}: {
  preview: MyEuclidReviewPagePreview | null;
  regions: MyEuclidOcrRegion[];
  isBusy: boolean;
  onRecognize: (rect: MyEuclidNormalizedRect) => Promise<void>;
  onUseText: (text: string) => void;
}) {
  const [start, setStart] = useState<Point | null>(null);
  const [selection, setSelection] = useState<MyEuclidNormalizedRect | null>(
    null
  );
  const pointAt = (event: React.PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp((event.clientX - bounds.left) / bounds.width),
      y: clamp((event.clientY - bounds.top) / bounds.height),
    };
  };
  const begin = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!preview?.available || isBusy) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const next = pointAt(event);
    setStart(next);
    setSelection({ x: next.x, y: next.y, width: 0, height: 0 });
  };
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if (start) setSelection(fromPoints(start, pointAt(event)));
  };
  const complete = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!start) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    const next = fromPoints(start, pointAt(event));
    setStart(null);
    setSelection(next.width >= 0.015 && next.height >= 0.015 ? next : null);
  };
  if (!preview)
    return (
      <div className="page-preview-loading">Generating local page image…</div>
    );
  if (!preview.available || !preview.dataUrl)
    return (
      <div className="page-preview-unavailable">
        <TextCursorInput size={20} />
        <span>
          <strong>This page can't be previewed visually</strong>
          <small>
            {preview.reason ?? "The page image isn't available yet."}
          </small>
        </span>
      </div>
    );
  return (
    <div className="ocr-region-selector">
      <div className="ocr-region-toolbar">
        <span>
          <MousePointer2 size={14} /> Drag on the page to select the area to
          recognize again
        </span>
        <button
          type="button"
          onClick={() => setSelection(null)}
          disabled={!selection || isBusy}
        >
          <RotateCcw size={13} /> Reset selection
        </button>
      </div>
      <div
        className="page-preview-stage"
        style={{
          aspectRatio: `${preview.width ?? 1} / ${preview.height ?? 1}`,
        }}
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={complete}
        onPointerCancel={() => {
          setStart(null);
          setSelection(null);
        }}
      >
        <img
          src={preview.dataUrl}
          alt={`Local preview of page ${preview.pageNumber}`}
          draggable={false}
        />
        {regions.map((region, index) => (
          <span
            className="persisted-region"
            key={region.id}
            style={{
              left: `${region.rect.x * 100}%`,
              top: `${region.rect.y * 100}%`,
              width: `${region.rect.width * 100}%`,
              height: `${region.rect.height * 100}%`,
            }}
            aria-label={`Recognized area ${index + 1}`}
          >
            <i>{index + 1}</i>
          </span>
        ))}
        {selection && (
          <span
            className="draft-region"
            style={{
              left: `${selection.x * 100}%`,
              top: `${selection.y * 100}%`,
              width: `${selection.width * 100}%`,
              height: `${selection.height * 100}%`,
            }}
          />
        )}
      </div>
      <div className="ocr-region-actions">
        <small>
          {selection
            ? `Selected ${(selection.width * 100).toFixed(0)}% × ${(selection.height * 100).toFixed(0)}% of the original page`
            : "No area selected yet"}
        </small>
        <button
          type="button"
          className="secondary-button"
          disabled={!selection || isBusy}
          onClick={() => selection && void onRecognize(selection)}
        >
          <ScanLine size={14} />{" "}
          {isBusy ? "Recognizing locally…" : "Recognize selected area"}
        </button>
      </div>
      {regions.length > 0 && (
        <div className="ocr-region-history">
          <p className="section-label">Recognized areas · {regions.length}</p>{" "}
          {regions.slice(0, 4).map((region, index) => (
            <article key={region.id}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <p>
                {region.ocrStatus === "failed"
                  ? "This local recognition didn't finish."
                  : region.ocrText || "No editable text extracted."}
              </p>
              <button
                type="button"
                onClick={() => onUseText(region.ocrText)}
                disabled={!region.ocrText}
              >
                <TextCursorInput size={13} /> Use text
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
