// Keep exact excerpts so citations can be checked against the selected source.
function terms(value) {
  const words = String(value || '').toLowerCase().match(/[a-z0-9]+|[\u3400-\u9fff]+/g) || [];
  return [...new Set(words.flatMap(w => /^[\u3400-\u9fff]/.test(w) && w.length > 1
    ? Array.from({length:w.length - 1}, (_, i) => w.slice(i,i+2)) : [w]))];
}
export function researchContext(files, query, priorityId) {
  const keys = terms(query);
  const score = text => keys.reduce((n,k) => n + Number(text.includes(k)), 0);
  const ranked = files.map((file, i) => {
    const text = file.text || '';
    const chunks = [];
    for (let start = 0; start < text.length; start += 1800) {
      const part = text.slice(start, start + 2000);
      chunks.push({start, part, score:score(part.toLowerCase())});
    }
    chunks.sort((a,b) => b.score-a.score || a.start-b.start);
    const rank = (file.id === priorityId ? 100000 : 0) + score(file.name.toLowerCase()) * 2 + (chunks[0]?.score || 0);
    const excerpt = text.length > 8000
      ? chunks.slice(0,4).sort((a,b)=>a.start-b.start).map(c=>c.part).join('\n[…]\n')
      : text;
    return {file, i, rank, excerpt};
  }).sort((a,b)=>b.rank-a.rank || a.i-b.i);
  const selected = [];
  let images = 0;
  for (const {file,excerpt} of ranked) {
    if (file.data && ++images > 2) continue;
    selected.push({...file, text:excerpt});
    if (selected.length === 12) break;
  }
  return selected;
}
