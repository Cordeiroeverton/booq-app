// Only fixed catalog hosts are queried. No account details are forwarded.
const cache = new Map();
async function read(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(6500),
    headers: { "User-Agent": "booq-local/1.0 (https://github.com/Cordeiroeverton/booq-app)" }
  });
  if (!response.ok) throw Error("Catálogo indisponível");
  return response.json();
}
async function google(q) {
  const data = await read("https://www.googleapis.com/books/v1/volumes?q=intitle:" + q + "&langRestrict=pt&maxResults=8");
  return (data.items || []).map(({volumeInfo:v}) => ({
    title:v.title,author:v.authors?.join(", "),total:v.pageCount,
    isbn:v.industryIdentifiers?.find(i=>i.type==="ISBN_13")?.identifier,
    edition:[v.publisher,v.publishedDate?.slice(0,4)].filter(Boolean).join(" · "),
    source:"Google Livros"
  }));
}
async function openLibrary(q) {
  const data = await read("https://openlibrary.org/search.json?title=" + q +
    "&limit=8&lang=pt&fields=title,author_name,cover_i,number_of_pages_median,first_publish_year");
  return data.docs.map(v=>({
    title:v.title, author:v.author_name?.join(", "),total:v.number_of_pages_median,
    coverId:v.cover_i,edition:v.first_publish_year ? "Obra de "+v.first_publish_year : "",
    source:"Open Library", estimated:true
  }));
}
module.exports = function(app, rateLimit) {
  app.get("/api/books",rateLimit({windowMs:60000,limit:60}),async(req,res)=>{
    const term = String(req.query.title || "").trim();
    if(!term || term.length>140) return res.sendStatus(400);
    const key=term.toLowerCase();
    const hit=cache.get(key);
    if(hit && hit.expiry>Date.now()) return res.json(hit.value);
    const q=encodeURIComponent(term);
    const results=await Promise.allSettled([google(q),openLibrary(q)]);
    const books=results.flatMap(r=>r.status==="fulfilled"?r.value:[]).filter(b=>b.title);
    if(results.every(r=>r.status==="rejected")) return res.sendStatus(503);
    const value={books,partial:results.some(r=>r.status==="rejected")};
    if(cache.size>=100) cache.delete(cache.keys().next().value);
    cache.set(key,{value,expiry:Date.now()+300000});
    res.json(value);
  });
  app.get("/api/covers/:id",async(req,res)=>{
    if(!/^\d{1,12}$/.test(req.params.id)) return res.sendStatus(400);
    try {
      const response=await fetch("https://covers.openlibrary.org/b/id/"+req.params.id+"-M.jpg?default=false",{signal:AbortSignal.timeout(7000)});
      if(!response.ok || !response.headers.get("content-type")?.startsWith("image/jpeg")) return res.sendStatus(404);
      res.set("Cache-Control","public, max-age=86400").type("jpg").send(Buffer.from(await response.arrayBuffer()));
    } catch {res.sendStatus(502)}
  });
}
