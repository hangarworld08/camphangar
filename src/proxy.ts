import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, verifyAdminSessionToken } from "@/lib/auth";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // A tela de login em si (/adm) sempre carrega — ela decide client-side se
  // mostra o formulário de senha ou o painel, checando /api/admin/session.
  if (pathname === "/adm") {
    return NextResponse.next();
  }

  // Todas as rotas de API administrativas (exceto login/session) exigem
  // cookie de sessão válido, verificado aqui no edge antes mesmo do handler.
  const publicAdminApi = ["/api/admin/login", "/api/admin/session"];
  if (pathname.startsWith("/api/admin") && !publicAdminApi.includes(pathname)) {
    const token = req.cookies.get(ADMIN_COOKIE)?.value;
    const valid = await verifyAdminSessionToken(token);
    if (!valid) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/adm", "/api/admin/:path*"],
};
