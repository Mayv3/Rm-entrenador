import { NextRequest, NextResponse } from "next/server";
import { encode } from "next-auth/jwt";

const previewCookie = "rm-recap-preview";

export function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(previewCookie);
  return response;
}

export async function POST(req: NextRequest) {
  const { username, password } = await req.json();

  const validUsername = process.env.LOGIN_USERNAME;
  const validPassword = process.env.LOGIN_PASSWORD;

  if (validUsername && validPassword && username === validUsername && password === validPassword) {
    const response = NextResponse.json({ ok: true });
    const secret = process.env.NEXTAUTH_SECRET;
    if (secret) {
      const maxAge = 8 * 3600;
      const token = await encode({ secret, salt: previewCookie, token: { recapPreview: true }, maxAge });
      response.cookies.set(previewCookie, token, {
        httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", maxAge,
      });
    }
    return response;
  }

  return NextResponse.json({ ok: false }, { status: 401 });
}
