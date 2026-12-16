import { NextRequest, NextResponse } from "next/server"
import { decode, getToken } from "next-auth/jwt"
import { supabase } from "@/lib/supabase-client"
import type { Recap } from "@/lib/rm-recap"

export async function GET(req: NextRequest) {
  const secret = process.env.NEXTAUTH_SECRET
  const id = Number(req.nextUrl.searchParams.get("alumno"))
  if (!secret || !Number.isSafeInteger(id) || id < 1) return new NextResponse(null, { status: 400 })
  const cookie = "rm-recap-preview"
  const preview = await decode({ secret, salt: cookie, token: req.cookies.get(cookie)?.value }).catch(() => null)
  if (!preview?.recapPreview) {
    const token = await getToken({ req, secret, cookieName: "next-auth.session-token" })
    if (!token?.email) return new NextResponse(null, { status: 401 })
    const { data, error } = await supabase.from("alumnos").select("email").eq("id", id).maybeSingle()
    if (error) return new NextResponse(null, { status: 503 })
    if (data?.email?.trim().toLowerCase() !== token.email.trim().toLowerCase()) {
      return new NextResponse(null, { status: 403 })
    }
  }
  // El recap ya viene procesado: lo deja el backend en alumno_recaps cada vez que cambian sus sesiones.
  const anio = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date()).slice(0, 4))
  const { data, error } = await supabase.from("alumno_recaps").select("datos").eq("alumno_id", id).eq("anio", anio).maybeSingle()
  if (error) return new NextResponse(null, { status: 503 })
  // Sin fila = todavía no entrenó este año.
  const recap: Recap = data?.datos ?? {
    anio, meses: Array(12).fill(0), diasSemana: Array(7).fill(0), dias: 0, fechas: [], racha: 0,
    progreso: null, musculo: null, favorito: null, reto: null,
  }
  return NextResponse.json(recap, { headers: { "Cache-Control": "private, no-store" } })
}
