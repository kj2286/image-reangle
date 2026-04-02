import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const { imageBase64, angle, view, camera, background } = await request.json();

    if (!imageBase64) {
      return NextResponse.json({ error: "No image provided" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key not configured" },
        { status: 500 }
      );
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash-image",
      generationConfig: {
        // @ts-expect-error - responseModalities with image is supported but not in types yet
        responseModalities: ["TEXT", "IMAGE"],
      },
    });

    const angleDesc = buildAngleDescription(angle);
    const viewDesc = buildViewDescription(view);
    const cameraDesc = buildCameraDescription(camera);
    const bgDesc = buildBackgroundDescription(background);

    const prompt = `You are an expert 3D rendering artist and cinematographer. Take this exact image and re-render it from a different perspective while STRICTLY preserving the original art style, colors, textures, and all visual details.

3D VIEW POSITION: ${viewDesc}
FINE-TUNE ANGLE: ${angleDesc}
CAMERA SHOT STYLE: ${cameraDesc}

Background: ${bgDesc}

CRITICAL RULES:
- Maintain the EXACT same art style (if cartoon, keep cartoon; if realistic, keep realistic; if watercolor, keep watercolor, etc.)
- Preserve all colors, textures, and visual characteristics
- The subject/object must be the same, just viewed from the specified position and camera angle
- Apply the 3D view position FIRST, then apply the camera shot style on top
- Render with high quality and clean edges
- The perspective change should look natural and physically accurate
- Output ONLY the re-rendered image, no text`;

    // Extract base64 data and mime type
    const matches = imageBase64.match(/^data:(.+?);base64,(.+)$/);
    let mimeType = "image/jpeg";
    let base64Data = imageBase64;

    if (matches) {
      mimeType = matches[1];
      base64Data = matches[2];
    }

    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          mimeType,
          data: base64Data,
        },
      },
    ]);

    const response = result.response;
    const parts = response.candidates?.[0]?.content?.parts;

    if (!parts) {
      return NextResponse.json(
        { error: "No response from Gemini" },
        { status: 500 }
      );
    }

    // Find the image part in the response
    for (const part of parts) {
      if (part.inlineData) {
        const imgData = part.inlineData.data;
        const imgMime = part.inlineData.mimeType || "image/png";
        return NextResponse.json({
          image: `data:${imgMime};base64,${imgData}`,
        });
      }
    }

    return NextResponse.json(
      { error: "No image generated in response" },
      { status: 500 }
    );
  } catch (error: unknown) {
    console.error("Render error:", error);
    const message =
      error instanceof Error ? error.message : "Unknown error occurred";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function buildViewDescription(view: string): string {
  const map: Record<string, string> = {
    front: "Viewing the subject straight from the front.",
    back: "Viewing the subject from behind (rear view, 180° rotated).",
    left: "Viewing the subject from the left side (90° left).",
    right: "Viewing the subject from the right side (90° right).",
    top: "Viewing the subject from directly above (top-down, bird's eye position).",
    bottom: "Viewing the subject from directly below (looking up from underneath).",
    "three-quarter": "Viewing from a classic three-quarter angle — 45° to the side and slightly elevated.",
    isometric: "Viewing from an isometric angle — equal 35° elevation and 45° rotation, like a 3D technical drawing.",
  };
  return map[view] || "Viewing from the front (default position).";
}

function buildAngleDescription(angle: {
  x: number;
  y: number;
  z: number;
}): string {
  const parts: string[] = [];

  if (angle.x !== 0) {
    parts.push(
      angle.x > 0
        ? `tilted ${Math.abs(angle.x)} degrees downward (looking from above)`
        : `tilted ${Math.abs(angle.x)} degrees upward (looking from below)`
    );
  }
  if (angle.y !== 0) {
    parts.push(
      angle.y > 0
        ? `rotated ${Math.abs(angle.y)} degrees to the right`
        : `rotated ${Math.abs(angle.y)} degrees to the left`
    );
  }
  if (angle.z !== 0) {
    parts.push(`rolled ${angle.z} degrees`);
  }

  return parts.length > 0 ? parts.join(", ") : "same front-facing angle";
}

function buildCameraDescription(camera: string): string {
  const map: Record<string, string> = {
    "eye-level": "Shot at eye level — camera is at the same height as the subject, straight on. Standard cinematic framing.",
    "high-angle": "High angle shot — camera is positioned above the subject, looking down. Makes the subject appear smaller or vulnerable.",
    "low-angle": "Low angle shot — camera is below the subject, looking up. Makes the subject appear powerful or imposing.",
    "birds-eye": "Bird's eye view — camera is directly overhead, looking straight down. Aerial perspective.",
    "worms-eye": "Worm's eye view — camera is on the ground, looking straight up at the subject from below.",
    "dutch": "Dutch angle (canted angle) — camera is tilted on its roll axis, creating a diagonal horizon line. Creates tension and unease.",
    "over-shoulder": "Over-the-shoulder shot — camera is positioned slightly behind and above the subject, as if looking over someone's shoulder.",
    "three-quarter": "Three-quarter view — camera is at a 45-degree angle to the side and slightly elevated. Classic portrait angle.",
    "profile": "Profile shot — camera is at a 90-degree side view, capturing the subject's silhouette/profile.",
    "close-up": "Close-up shot — camera is very close to the subject, filling the frame with detail. Tight framing on the subject.",
    "wide": "Wide shot — camera is pulled far back, showing the full subject and surrounding environment. Establishing shot.",
    "back": "Rear view — camera is positioned behind the subject, showing the back.",
  };
  return map[camera] || "";
}

function buildBackgroundDescription(background: string): string {
  if (background === "transparent") {
    return "The background must be completely transparent (alpha channel). Only render the subject with no background.";
  }
  if (background === "white") {
    return "Place the subject on a clean, pure white background.";
  }
  if (background === "black") {
    return "Place the subject on a pure black background.";
  }
  if (background.startsWith("#")) {
    return `Place the subject on a solid ${background} colored background.`;
  }
  return "Keep the original background.";
}
