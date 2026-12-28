import { supabase } from "../lib/supabase.js";

// Tests y videos de la sección "Alumnos online" del portal.

export async function getContenidoOnline(_req, res) {
  const { data, error } = await supabase
    .from("online_contenido")
    .select("*")
    .order("id", { ascending: true });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
}

const texto = (v, largo) => String(v ?? "").trim().slice(0, largo);

// Valida un test o video del body. Devuelve { fila } o { error }.
function leerItem(body) {
  const tipo = body?.tipo;
  const titulo = texto(body?.titulo, 200);
  const detalle = texto(body?.detalle, 1000) || null;
  const url = texto(body?.url, 500) || null;
  const angulo = texto(body?.angulo, 100) || null;
  const repeticiones = texto(body?.repeticiones, 100) || null;

  if (!["test", "video"].includes(tipo) || !titulo) return { error: "Faltan el tipo o el título" };
  // El link se muestra al alumno como <a href>: solo http(s).
  if (url && !/^https?:\/\//i.test(url)) return { error: "El link tiene que empezar con http:// o https://" };
  if (tipo === "video" && !url) return { error: "El video necesita un link" };
  return { fila: { tipo, titulo, detalle, url, angulo, repeticiones } };
}

export async function createContenidoOnline(req, res) {
  const { fila, error: invalido } = leerItem(req.body);
  if (invalido) return res.status(400).json({ error: invalido });

  const { data, error } = await supabase.from("online_contenido").insert([fila]).select().single();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
}

export async function updateContenidoOnline(req, res) {
  const { fila, error: invalido } = leerItem(req.body);
  if (invalido) return res.status(400).json({ error: invalido });

  const { data, error } = await supabase
    .from("online_contenido")
    .update(fila)
    .eq("id", req.params.id)
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
}

export async function getTextosOnline(_req, res) {
  const { data, error } = await supabase.from("online_textos").select("titulo, intro, cierre").eq("id", 1).maybeSingle();
  if (error) return res.status(500).json({ error: error.message });
  res.json(data ?? { titulo: "", intro: "", cierre: "" });
}

export async function saveTextosOnline(req, res) {
  const fila = {
    id: 1,
    titulo: texto(req.body?.titulo, 200),
    intro: texto(req.body?.intro, 2000),
    cierre: texto(req.body?.cierre, 2000),
  };
  const { error } = await supabase.from("online_textos").upsert(fila);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
}

export async function deleteContenidoOnline(req, res) {
  const { error } = await supabase.from("online_contenido").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
}
