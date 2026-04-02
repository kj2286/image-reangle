import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const { imageBase64, angle, camera, background } = await request.json();

    if (!imageBase64) {
      return NextResponse.json({ error: "No image provided" }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OpenAI API key not configured" },
        { status: 500 }
      );
    }

    const angleDesc = buildAngleDescription(angle);
    const cameraDesc = buildCameraDescription(camera);
    const bgDesc = buildBackgroundDescription(background);

    const prompt = `You are an expert 3D rendering artist. Take this exact image and re-render it from a different perspective while STRICTLY preserving the original art style, colors, textures, and all visual details.

New viewpoint: ${angleDesc}. ${cameraDesc}.

Background: ${bgDesc}.

CRITICAL RULES:
- Maintain the EXACT same art style (if cartoon, keep cartoon; if realistic, keep realistic; if watercolor, keep watercolor, etc.)
- Preserve all colors, textures, and visual characteristics
- The subject/object must be the same, just viewed from the specified angle
- Render with high quality and clean edges
- The perspective change should look natural and physically accurate`;

    const base64Data = imageBase64.split(",")[1] || imageBase64;
    const imageBuffer = Buffer.from(base64Data, "base64");
    const imageBlob = new Blob([imageBuffer], { type: "image/png" });

    const formData = new FormData();
    formData.append("model", "gpt-image-1");
    formData.append("image", imageBlob, "input.png");
    formData.append("prompt", prompt);
    formData.append("size", "1024x1024");
    formData.append("quality", "high");

    const response = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        (errorData as { error?: { message?: string } }).error?.message ||
          `OpenAI API error: ${response.status}`
      );
    }

    const data = await response.json();
    const outputBase64 = (data as { data?: { b64_json?: string }[] }).data?.[0]
      ?.b64_json;

    if (!outputBase64) {
      return NextResponse.json(
        { error: "Failed to generate image" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      image: `data:image/png;base64,${outputBase64}`,
    });
  } catch (error: unknown) {
    console.error("Render error:", error);
    const message =
      error instanceof Error ? error.message : "Unknown error occurred";
    return NextResponse.json({ error: message }, { status: 500 });
  }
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
    front: "Viewed straight from the front",
    back: "Viewed from behind",
    left: "Viewed from the left side",
    right: "Viewed from the right side",
    top: "Viewed from directly above (bird's eye view)",
    bottom: "Viewed from directly below (worm's eye view)",
    "three-quarter":
      "Viewed from a three-quarter angle (45 degrees to the side and slightly above)",
    isometric:
      "Viewed from an isometric perspective (equal angles from all axes)",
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
