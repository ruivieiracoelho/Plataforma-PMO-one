import { NextResponse, type NextRequest } from "next/server";

// Verificação otimista: sem cookie de sessão, vai para /login. A verificação real é feita no servidor.
export function proxy(req: NextRequest) {
  if (!req.cookies.get("ppm_sessao")) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|_next/static|_next/image|favicon.ico).*)"],
};
