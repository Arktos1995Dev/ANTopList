export async function onRequest({ params }) {
  const id = String(params.id || '');
  if (!/^\d+$/.test(id)) return new Response('Not found', { status: 404 });
  const cache = caches.default;
  const cacheKey = new Request(`https://animetop-cache.invalid/anime/${id}`);
  let lookup = await cache.match(cacheKey);
  if (!lookup) {
    lookup = await fetch(`https://api.jikan.moe/v4/anime/${id}`);
    if (lookup.ok) {
      const cachedLookup = new Response(lookup.clone().body, lookup);
      cachedLookup.headers.set('Cache-Control', 'public, max-age=86400');
      await cache.put(cacheKey, cachedLookup);
    }
  }
  if (!lookup.ok) return new Response('Image not found', { status: 404 });
  const anime = await lookup.json();
  const imageUrl = anime.data?.images?.jpg?.image_url || anime.data?.images?.webp?.image_url;
  if (!imageUrl) return new Response('Image not found', { status: 404 });
  const image = await fetch(imageUrl);
  if (!image.ok) return new Response('Image not found', { status: 404 });
  const headers = new Headers(image.headers);
  headers.set('Cache-Control', 'public, max-age=86400, s-maxage=604800');
  headers.set('Access-Control-Allow-Origin', '*');
  return new Response(image.body, { status: 200, headers });
}
