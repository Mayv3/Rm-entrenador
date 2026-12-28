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

export async function createContenidoOnline(req, res) {
  const { tipo } = req.body ?? {};
  const titulo = String(req.body?.titulo ?? "").trim().slice(0, 200);
  const detalle = String(req.body?.detalle ?? "").trim().slice(0, 1000) || null;
  const url = String(req.body?.url ?? "").trim() || null;

  if (!["test", "video"].includes(tipo) || !titulo) {
    return res.status(400).json({ error: "Faltan el tipo o el título" });
  }
  // El link se muestra al alumno como <a href>: solo http(s).
  if (url && !/^https?:\/\//i.test(url)) {
    return res.status(400).json({ error: "El link tiene que empezar con http:// o https://" });
  }
  if (tipo === "video" && !url) return res.status(400).json({ error: "El video necesita un link" });

  const { data, error } = await supabase
    .from("online_contenido")
    .insert([{ tipo, titulo, detalle, url }])
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
}

export async function deleteContenidoOnline(req, res) {
  const { error } = await supabase.from("online_contenido").delete().eq("id", req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
}
