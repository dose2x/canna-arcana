// Sends the extra addresses to the one real address, so a grower's saved vault
// (kept by the browser per address) always lives at canna-arcana.com.
//   canna-arcana.app, www.canna-arcana.app  ->  https://canna-arcana.com/app/
//   www.canna-arcana.com/anything           ->  https://canna-arcana.com/anything
export default {
  fetch(request) {
    const url = new URL(request.url);
    const target = url.hostname.endsWith("canna-arcana.app")
      ? "https://canna-arcana.com/app/"
      : `https://canna-arcana.com${url.pathname}${url.search}`;
    return new Response(null, { status: 301, headers: { Location: target, "Cache-Control": "public, max-age=86400" } });
  },
};
