import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { join } from "path";

const VALID_BROWSERS = ["chrome", "edge", "brave", "opera"] as const;

export async function GET(req: NextRequest) {
  const browser = req.nextUrl.searchParams.get("browser");
  const os = req.nextUrl.searchParams.get("os");

  if (os !== "windows") {
    return NextResponse.json({ error: "Unsupported OS" }, { status: 400 });
  }

  if (!browser || !VALID_BROWSERS.includes(browser as typeof VALID_BROWSERS[number])) {
    return NextResponse.json({ error: "Invalid browser" }, { status: 400 });
  }

  const filename = `qr8ed-${browser}-windows.bat`;
  const filepath = join(process.cwd(), "installers", "dist", filename);

  try {
    const content = await readFile(filepath);
    return new NextResponse(content, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Installer not found" }, { status: 404 });
  }
}
