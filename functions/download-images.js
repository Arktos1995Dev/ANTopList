export async function onRequestPost({ request }) {
  try {
    const { animeTitles } = await request.json();
    if (!Array.isArray(animeTitles)) return Response.json({ message: 'animeTitles must be an array' }, { status: 400 });
    const mapping = {};
    for (const rawTitle of [...new Set(animeTitles)].slice(0, 100)) {
      const title = String(rawTitle).trim();
      if (!title) continue;
      const response = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(title)}&limit=1`);
      if (!response.ok) continue;
      const result = await response.json();
      const anime = result.data?.[0];
      if (anime?.mal_id && !anime.images?.jpg?.image_url?.includes('questionmark')) mapping[title] = anime.mal_id;
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
    return Response.json(mapping);
  } catch (error) {
    console.error('Anime image lookup failed:', error);
    return Response.json({ message: 'Unable to look up anime images' }, { status: 502 });
  }
}
