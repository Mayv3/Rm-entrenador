import { supabase } from "../lib/supabase.js";

// Campos de texto que acepta el formulario público, con su largo máximo.
const LARGOS = {
  nombre: 100,
  telefono: 30,
  email: 120,
  fecha_de_nacimiento: 10,
  sexo: 20,
  contacto_emergencia_nombre: 100,
  contacto_emergencia_telefono: 30,
  salud: 1000,
  objetivo: 1000,
};

const OPCIONALES = ["salud", "objetivo"];

const hoyArgentina = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

export const crearSolicitud = async (req, res) => {
  const solicitud = {};
  for (const [campo, largo] of Object.entries(LARGOS)) {
    const valor = req.body?.[campo];
    solicitud[campo] = typeof valor === "string" ? valor.trim().slice(0, largo) || null : null;
  }

  const faltan = Object.keys(LARGOS).filter((c) => !OPCIONALES.includes(c) && !solicitud[c]);
  if (faltan.length) return res.status(400).json({ message: "Completá todos los campos obligatorios." });

  solicitud.email = solicitud.email.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(solicitud.email)) {
    return res.status(400).json({ message: "El email no es válido." });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(solicitud.fecha_de_nacimiento) || solicitud.fecha_de_nacimiento > hoyArgentina()) {
    return res.status(400).json({ message: "La fecha de nacimiento no es válida." });
  }

  solicitud.online = req.body?.online === true;

  // Ficha de diagnóstico completa: lista de { pregunta, respuesta }.
  const respuestas = Array.isArray(req.body?.respuestas) ? req.body.respuestas : [];
  solicitud.respuestas = respuestas
    .slice(0, 30)
    .map((r) => ({
      pregunta: String(r?.pregunta ?? "").trim().slice(0, 200),
      respuesta: String(r?.respuesta ?? "").trim().slice(0, 1000),
    }))
    .filter((r) => r.pregunta && r.respuesta);

  const { error } = await supabase.from("solicitudes_alta").insert([solicitud]);

  if (error?.code === "23505") {
    return res.status(409).json({ message: "Ya recibimos tus datos. Tu profe los tiene que revisar." });
  }
  if (error) {
    console.error("Error creando solicitud de alta:", error);
    return res.status(500).json({ message: "No se pudo enviar el formulario. Probá de nuevo." });
  }
  return res.json({ success: true });
};

// Incluye las aprobadas para poder volver a consultar su ficha de diagnóstico.
export const getSolicitudes = async (req, res) => {
  const { data, error } = await supabase
    .from("solicitudes_alta")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error obteniendo solicitudes:", error);
    return res.status(500).json({ message: "No se pudieron obtener las solicitudes" });
  }
  return res.json(data);
};

export const aprobarSolicitud = async (req, res) => {
  const { id } = req.params;
  const { modalidad } = req.body ?? {};
  if (!modalidad) return res.status(400).json({ message: "Elegí el tipo de plan" });

  const { data: solicitud, error: fetchError } = await supabase
    .from("solicitudes_alta")
    .select("*")
    .eq("id", id)
    .single();

  if (fetchError || !solicitud) return res.status(404).json({ message: "Solicitud no encontrada" });
  if (solicitud.estado === "aprobada") return res.status(409).json({ message: "La solicitud ya fue aprobada" });

  // El portal identifica al alumno por email: no puede haber dos.
  const emailLiteral = solicitud.email.replace(/[\\%_]/g, "\\$&");
  const { data: repetidos, error: repetidosError } = await supabase
    .from("alumnos")
    .select("nombre")
    .ilike("email", emailLiteral)
    .limit(1);

  if (repetidosError) return res.status(500).json({ message: "No se pudo verificar el email" });
  if (repetidos.length) {
    return res.status(409).json({ message: `Ya hay un alumno con ese email: ${repetidos[0].nombre}` });
  }

  // Marcar primero: si llegan dos aprobaciones a la vez, solo una crea el alumno.
  const { data: tomada, error: tomarError } = await supabase
    .from("solicitudes_alta")
    .update({ estado: "aprobada", resuelta_at: new Date().toISOString() })
    .eq("id", id)
    .eq("estado", solicitud.estado)
    .select("id");

  if (tomarError) return res.status(500).json({ message: "No se pudo aprobar la solicitud" });
  if (!tomada.length) return res.status(409).json({ message: "La solicitud ya fue resuelta" });

  const { data: alumno, error: insertError } = await supabase
    .from("alumnos")
    .insert([{
      nombre: solicitud.nombre,
      modalidad,
      telefono: solicitud.telefono,
      email: solicitud.email,
      fecha_de_nacimiento: solicitud.fecha_de_nacimiento,
      sexo: solicitud.sexo,
      contacto_emergencia_nombre: solicitud.contacto_emergencia_nombre,
      contacto_emergencia_telefono: solicitud.contacto_emergencia_telefono,
      salud: solicitud.salud,
      objetivo: solicitud.objetivo,
      online: solicitud.online === true,
      fecha_de_inicio: hoyArgentina(),
    }])
    .select("id")
    .single();

  if (insertError) {
    console.error("Error creando alumno desde solicitud:", insertError);
    await supabase
      .from("solicitudes_alta")
      .update({ estado: solicitud.estado, resuelta_at: solicitud.resuelta_at })
      .eq("id", id);
    return res.status(500).json({ message: "No se pudo crear el alumno" });
  }

  await supabase.from("solicitudes_alta").update({ alumno_id: alumno.id }).eq("id", id);
  return res.json({ success: true, alumno_id: alumno.id });
};

export const rechazarSolicitud = async (req, res) => {
  const { data, error } = await supabase
    .from("solicitudes_alta")
    .update({ estado: "rechazada", resuelta_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .eq("estado", "pendiente")
    .select("id");

  if (error) return res.status(500).json({ message: "No se pudo rechazar la solicitud" });
  if (!data.length) return res.status(409).json({ message: "La solicitud ya fue resuelta" });
  return res.json({ success: true });
};
