// Only /media/ files pass through here. iPhones and Safari ask for videos in pieces (HTTP range
// requests), which the static host doesn't answer. This returns the piece they ask for.
// It reads nothing about the visitor and stores nothing.
export default {
  async fetch(request, env) {
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || "");
    const asset = await env.ASSETS.fetch(new Request(request.url, { method: request.method }));
    if (asset.status !== 200 || request.method !== "GET") return asset;
    const headers = new Headers(asset.headers);
    headers.set("accept-ranges", "bytes");
    if (!range || (!range[1] && !range[2])) return new Response(asset.body, { headers });

    const file = await asset.arrayBuffer(), size = file.byteLength;
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    headers.set("content-range", `bytes ${start}-${end}/${size}`);
    headers.set("content-length", String(end - start + 1));
    return new Response(file.slice(start, end + 1), { status: 206, headers });
  },
};
