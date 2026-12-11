import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const baseUrl = req.nextUrl.origin;
  const callbackUrl = `${baseUrl}/api/auth/mobile-callback`;

  return new NextResponse(
    `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Signing in…</title></head>
<body style="background:#0a0a0a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
<p>Redirecting to Google…</p>
<script>
fetch("/api/auth/csrf")
  .then(r => r.json())
  .then(({csrfToken}) => {
    const form = document.createElement("form");
    form.method = "POST";
    form.action = "/api/auth/signin/google";
    const t = document.createElement("input");
    t.type = "hidden"; t.name = "csrfToken"; t.value = csrfToken;
    const c = document.createElement("input");
    c.type = "hidden"; c.name = "callbackUrl"; c.value = ${JSON.stringify(callbackUrl)};
    form.appendChild(t);
    form.appendChild(c);
    document.body.appendChild(form);
    form.submit();
  });
</script>
</body></html>`,
    { status: 200, headers: { "Content-Type": "text/html" } }
  );
}
