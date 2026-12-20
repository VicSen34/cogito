// Bundles the game into one self-contained HTML file: dist/cogito.html.
// That file can be published as an artifact, or copied to a phone and opened offline.
const fs = require('fs'), path = require('path');
const root = __dirname;
const src = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const css = [...src.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => read(m[1])).join('\n');
const js = [...src.matchAll(/<script src="([^"]+)"><\/script>/g)]
  .map((m) => `// ---- ${m[1]} ----\n${read(m[1]).replace(/<\/script/gi, '<\\/script')}`)
  .join('\n');
const head = src.match(/<head>([\s\S]*?)<\/head>/)[1]
  .replace(/<link rel="stylesheet"[^>]*>\s*/g, '')
  .replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n  <meta name="claude:viewport-fit-sides" content="cover">');

const out = `<!doctype html>
<html lang="es">
<head>${head}  <style>
${css}
  </style>
</head>
<body>
  <div id="app"></div>
  <script>
${js}
  </script>
</body>
</html>
`;
// The artifact host supplies its own document skeleton, so that variant is body content only.
const artifact = `<title>Cogito</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
${css}
</style>
<div id="app"></div>
<script>
${js}
</script>
`;
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'cogito.html'), out);
fs.writeFileSync(path.join(root, 'dist', 'cogito-artifact.html'), artifact);
console.log(`dist/cogito.html  ${(out.length / 1024).toFixed(1)} KB`);
