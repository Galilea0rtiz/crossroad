import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  if (req.method === "GET") {
    const { data, error } = await supabase
      .from("stories")
      .select("id, title, category, age, happiness, description, created_at")
      .order("created_at", { ascending: true });

    if (error) return res.status(500).json({ error: error.message });

    // Let Vercel's edge cache answer repeat visits instantly; refresh in the background
    res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=300");

    return res.status(200).json(data);
  }

  if (req.method === "POST") {
    const story = req.body;

    const { data, error } = await supabase
      .from("stories")
      .insert([story])
      .select()
      .single();

    if (error) return res.status(500).json({ error: error.message });

    return res.status(201).json(data);
  }

  return res.status(405).json({ error: "Method not allowed" });
}
