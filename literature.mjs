import {XMLParser} from 'fast-xml-parser';
const validId = /^(?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?$/;
export async function arxiv(query) {
  const direct = query
    .trim()
    .replace(/^https?:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf)\//, '')
    .replace(/\.pdf$/, '');
  const args = validId.test(direct) ? {id_list: direct} : {search_query: 'all:' + query};
  const url = new URL('https://export.arxiv.org/api/query');
  url.search = new URLSearchParams({...args, max_results: '6'}).toString();
  const r = await fetch(url, {signal: AbortSignal.timeout(22000)});
  if (!r.ok) throw Error('arXiv 暂不可用，HTTP ' + r.status);
  const xml = await r.text();
  const feed = new XMLParser({processEntities: false}).parse(xml).feed;
  const arr = (v) => (Array.isArray(v) ? v : v ? [v] : []);
  return arr(feed?.entry)
    .map((e) => {
      const id = String(e.id).split('/abs/').pop();
      return {
        id,
        title: String(e.title).replace(/\s+/g, ' '),
        url: 'https://arxiv.org/abs/' + id,
        year: String(e.published).slice(0, 4),
        journal: 'arXiv',
        authors: arr(e.author)
          .slice(0, 4)
          .map((a) => a.name)
          .join(', '),
        abstract: String(e.summary || '').replace(/\s+/g, ' '),
        doi: 'arXiv ' + id,
      };
    })
    .filter((p) => validId.test(p.id));
}
export async function paperPDF(id) {
  if (!validId.test(id)) return Response.json({error: 'arXiv 编号无效'}, {status: 400});
  const res = await fetch('https://arxiv.org/pdf/' + id, {
    redirect: 'error',
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok || !res.headers.get('content-type')?.includes('pdf'))
    return Response.json({error: '无法下载该论文 PDF，请手动添加文件。'}, {status: 502});
  if (Number(res.headers.get('content-length') || 0) > 16 * 1024 * 1024)
    return Response.json({error: 'PDF 超过 16 MB'}, {status: 413});
  return new Response(res.body, {
    headers: {'Content-Type': 'application/pdf', 'X-Content-Type-Options': 'nosniff'},
  });
}
