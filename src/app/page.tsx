"use client";

import { useState, useCallback, useRef } from "react";
import {
  Upload,
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Eye,
  Cube,
  DownloadSimple,
  Trash,
  SpinnerGap,
  Camera,
  ImageSquare,
} from "@phosphor-icons/react";

type Angle = { x: number; y: number; z: number };
type CameraPreset = "front" | "back" | "left" | "right" | "top" | "bottom" | "three-quarter" | "isometric";

const CAMERA_PRESETS: { id: CameraPreset; label: string; icon: string }[] = [
  { id: "front", label: "Front", icon: "F" },
  { id: "back", label: "Back", icon: "B" },
  { id: "left", label: "Left", icon: "L" },
  { id: "right", label: "Right", icon: "R" },
  { id: "top", label: "Top", icon: "T" },
  { id: "bottom", label: "Bottom", icon: "Bt" },
  { id: "three-quarter", label: "3/4 View", icon: "3/4" },
  { id: "isometric", label: "Iso", icon: "ISO" },
];

const BG_OPTIONS = [
  { id: "original", label: "Original", color: "", style: "bg-gradient-to-br from-neutral-200 to-neutral-300" },
  { id: "white", label: "White", color: "#ffffff", style: "bg-white border border-neutral-200" },
  { id: "black", label: "Black", color: "#000000", style: "bg-black" },
  { id: "transparent", label: "None", color: "transparent", style: "checkerboard" },
];

export default function Home() {
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [angle, setAngle] = useState<Angle>({ x: 0, y: 0, z: 0 });
  const [camera, setCamera] = useState<CameraPreset>("front");
  const [background, setBackground] = useState("original");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      setUploadedImage(e.target?.result as string);
      setResultImage(null);
      setError(null);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFileUpload(file);
    },
    [handleFileUpload]
  );

  const CAMERA_ANGLES: Record<CameraPreset, Angle> = {
    front:          { x: 0,   y: 0,   z: 0 },
    back:           { x: 0,   y: 180, z: 0 },
    left:           { x: 0,   y: -90, z: 0 },
    right:          { x: 0,   y: 90,  z: 0 },
    top:            { x: 90,  y: 0,   z: 0 },
    bottom:         { x: -90, y: 0,   z: 0 },
    "three-quarter":{ x: 30,  y: 45,  z: 0 },
    isometric:      { x: 35,  y: 45,  z: 0 },
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    setCamera(preset);
    setAngle(CAMERA_ANGLES[preset]);
  };

  const adjustAngle = (axis: keyof Angle, delta: number) => {
    setAngle((prev) => ({
      ...prev,
      [axis]: Math.max(-180, Math.min(180, prev[axis] + delta)),
    }));
    setCamera("front"); // reset preset when manually adjusting
  };

  const handleRender = async () => {
    if (!uploadedImage) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: uploadedImage,
          angle,
          camera,
          background: background === "original" ? "original" : background === "transparent" ? "transparent" : BG_OPTIONS.find((b) => b.id === background)?.color || background,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResultImage(data.image);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Rendering failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = () => {
    if (!resultImage) return;
    const a = document.createElement("a");
    a.href = resultImage;
    a.download = `reangle-${Date.now()}.png`;
    a.click();
  };

  const resetAll = () => {
    setUploadedImage(null);
    setResultImage(null);
    setAngle({ x: 0, y: 0, z: 0 });
    setCamera("front");
    setBackground("original");
    setError(null);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 bg-white">
        <div className="flex items-center gap-2.5">
          <Cube size={22} weight="bold" />
          <h1 className="text-base font-semibold tracking-tight">ReAngle</h1>
        </div>
        <p className="text-xs text-neutral-400 hidden sm:block">
          Upload. Adjust. Re-render.
        </p>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row">
        {/* Left: Canvas Area */}
        <div className="flex-1 flex flex-col p-6 lg:p-8 gap-6">
          {/* Upload / Preview */}
          {!uploadedImage ? (
            <div
              className={`flex-1 flex flex-col items-center justify-center border-2 border-dashed rounded-2xl transition-colors cursor-pointer min-h-[360px] ${
                isDragging
                  ? "border-neutral-400 bg-neutral-100"
                  : "border-neutral-300 bg-white hover:border-neutral-400 hover:bg-neutral-50"
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="flex flex-col items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-neutral-100 flex items-center justify-center">
                  <Upload size={24} className="text-neutral-400" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium text-neutral-600">
                    Drop image here or click to upload
                  </p>
                  <p className="text-xs text-neutral-400 mt-1">
                    PNG, JPG, WEBP up to 10MB
                  </p>
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-4 min-h-[360px]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">
                  {resultImage ? "Result" : "Original"}
                </span>
                <div className="flex items-center gap-2">
                  {resultImage && (
                    <button
                      onClick={handleDownload}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-neutral-900 text-white rounded-lg hover:bg-neutral-700 transition-colors"
                    >
                      <DownloadSimple size={14} />
                      Download
                    </button>
                  )}
                  <button
                    onClick={resetAll}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-500 bg-neutral-100 rounded-lg hover:bg-neutral-200 transition-colors"
                  >
                    <Trash size={14} />
                    Reset
                  </button>
                </div>
              </div>

              <div className="flex-1 relative rounded-2xl overflow-hidden bg-white border border-neutral-200 flex items-center justify-center">
                {isLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/80 backdrop-blur-sm gap-3">
                    <SpinnerGap
                      size={32}
                      className="text-neutral-900 animate-spin"
                    />
                    <p className="text-sm text-neutral-500">
                      Re-rendering from new angle...
                    </p>
                  </div>
                )}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resultImage || uploadedImage}
                  alt="Preview"
                  className="max-w-full max-h-[500px] object-contain"
                />
              </div>

              {/* Before/After toggle when result exists */}
              {resultImage && (
                <div className="flex items-center justify-center gap-3">
                  <button
                    onClick={() => setResultImage(null)}
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-neutral-500 bg-neutral-100 rounded-lg hover:bg-neutral-200 transition-colors"
                  >
                    <ImageSquare size={14} />
                    View Original
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">
              {error}
            </div>
          )}
        </div>

        {/* Right: Controls Panel */}
        {uploadedImage && (
          <div className="w-full lg:w-[340px] border-t lg:border-t-0 lg:border-l border-neutral-200 bg-white p-6 flex flex-col gap-6 overflow-y-auto">
            {/* Angle Controls */}
            <section>
              <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-4">
                Rotation Angle
              </h3>

              {/* X axis */}
              <AngleSlider
                label="Pitch (X)"
                value={angle.x}
                onChange={(v) => { setAngle((p) => ({ ...p, x: v })); setCamera("front"); }}
                onStep={(d) => adjustAngle("x", d)}
                iconUp={<ArrowUp size={14} />}
                iconDown={<ArrowDown size={14} />}
              />

              {/* Y axis */}
              <AngleSlider
                label="Yaw (Y)"
                value={angle.y}
                onChange={(v) => { setAngle((p) => ({ ...p, y: v })); setCamera("front"); }}
                onStep={(d) => adjustAngle("y", d)}
                iconUp={<ArrowRight size={14} />}
                iconDown={<ArrowLeft size={14} />}
              />

              {/* Z axis */}
              <AngleSlider
                label="Roll (Z)"
                value={angle.z}
                onChange={(v) => { setAngle((p) => ({ ...p, z: v })); setCamera("front"); }}
                onStep={(d) => adjustAngle("z", d)}
                iconUp={<ArrowClockwise size={14} />}
                iconDown={<ArrowCounterClockwise size={14} />}
              />
            </section>

            {/* Camera Presets */}
            <section>
              <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">
                Camera Preset
              </h3>
              <div className="grid grid-cols-4 gap-2">
                {CAMERA_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => handleCameraPreset(preset.id)}
                    className={`flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl text-xs font-medium transition-all ${
                      camera === preset.id
                        ? "bg-neutral-900 text-white"
                        : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                    }`}
                  >
                    <Eye size={16} />
                    <span className="text-[10px]">{preset.label}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Background */}
            <section>
              <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">
                Background
              </h3>
              <div className="flex gap-2">
                {BG_OPTIONS.map((bg) => (
                  <button
                    key={bg.id}
                    onClick={() => setBackground(bg.id)}
                    className={`flex flex-col items-center gap-1.5 flex-1 py-2 rounded-xl transition-all ${
                      background === bg.id
                        ? "ring-2 ring-neutral-900 ring-offset-2"
                        : "hover:opacity-80"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg ${bg.style}`}
                    />
                    <span className="text-[10px] font-medium text-neutral-500">
                      {bg.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Custom color input */}
              <div className="mt-3 flex items-center gap-2">
                <input
                  type="color"
                  value={
                    background.startsWith("#") ? background : "#ffffff"
                  }
                  onChange={(e) => setBackground(e.target.value)}
                  className="w-8 h-8 rounded-lg border border-neutral-200 cursor-pointer"
                />
                <span className="text-xs text-neutral-400">Custom color</span>
              </div>
            </section>

            {/* Render Button */}
            <button
              onClick={handleRender}
              disabled={isLoading}
              className="mt-auto w-full py-3.5 bg-neutral-900 text-white text-sm font-semibold rounded-xl hover:bg-neutral-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <SpinnerGap size={18} className="animate-spin" />
                  Rendering...
                </>
              ) : (
                <>
                  <Camera size={18} />
                  Re-render
                </>
              )}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

function AngleSlider({
  label,
  value,
  onChange,
  onStep,
  iconUp,
  iconDown,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  onStep: (delta: number) => void;
  iconUp: React.ReactNode;
  iconDown: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-neutral-600">{label}</span>
        <div className="flex items-center gap-1">
          <input
            type="number"
            value={value}
            onChange={(e) => {
              const v = parseInt(e.target.value) || 0;
              onChange(Math.max(-180, Math.min(180, v)));
            }}
            className="w-14 text-right text-xs font-mono bg-neutral-100 rounded-md px-2 py-1 border-0 outline-none focus:ring-1 focus:ring-neutral-300"
          />
          <span className="text-[10px] text-neutral-400">deg</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onStep(-15)}
          className="w-7 h-7 flex items-center justify-center rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-600 transition-colors"
        >
          {iconDown}
        </button>
        <input
          type="range"
          min={-180}
          max={180}
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value))}
          className="flex-1"
        />
        <button
          onClick={() => onStep(15)}
          className="w-7 h-7 flex items-center justify-center rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-600 transition-colors"
        >
          {iconUp}
        </button>
      </div>
    </div>
  );
}
