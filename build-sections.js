const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const js = fs.readFileSync('app.js', 'utf8');

const base = html
  .replace('<link rel="stylesheet" href="styles.css">', `<style>\n${css}\n</style>`)
  .replace('<script src="app.js"></script>', `<script>\n${js}\n</script>`);

const sections = [
  { id: 'hero', file: 'preview-hero.html', scroll: 0 },
  { id: 'inventory', file: 'preview-inventory.html', scroll: 'document.getElementById("inventory").scrollIntoView()' },
  { id: 'comparison', file: 'preview-comparison.html', scroll: 'document.getElementById("compare").scrollIntoView()' },
  { id: 'about', file: 'preview-about.html', scroll: 'document.getElementById("about").scrollIntoView()' },
  { id: 'testimonials', file: 'preview-testimonials.html', scroll: 'document.getElementById("testimonials").scrollIntoView()' },
  { id: 'contact', file: 'preview-contact.html', scroll: 'document.getElementById("contact").scrollIntoView()' },
];

for (const s of sections) {
  let content = base;
  if (s.scroll !== 0) {
    // Add auto-scroll script before closing body
    content = content.replace('</body>', `<script>window.onload=function(){setTimeout(function(){${s.scroll}},500);};</script>\n</body>`);
  }
  fs.writeFileSync(s.file, content);
  console.log(`${s.file} created`);
}
