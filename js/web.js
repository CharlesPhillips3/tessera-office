/* Tessera Web Studio — visual HTML page builder with Design / Split / Code / Preview views */
(() => {
const I = T.icons;
const PRESETS = {
  amber: { name: 'Amber', primary: '#b7790a', bg: '#ffffff', text: '#1d1b16', alt: '#f6f1e6', head: 'Figtree', font: 'Figtree', radius: 10 },
  ocean: { name: 'Ocean', primary: '#0a63c9', bg: '#ffffff', text: '#122033', alt: '#eaf2fb', head: 'Space Grotesk', font: 'Figtree', radius: 8 },
  forest: { name: 'Forest', primary: '#2f7d32', bg: '#fbfdf9', text: '#18261a', alt: '#e8f1e4', head: 'Lora', font: 'Figtree', radius: 6 },
  mono: { name: 'Mono', primary: '#111111', bg: '#ffffff', text: '#111111', alt: '#f2f2f2', head: 'Space Grotesk', font: 'IBM Plex Mono', radius: 0 },
  night: { name: 'Night', primary: '#5ec2a8', bg: '#12151c', text: '#e9ecf2', alt: '#1b2030', head: 'Figtree', font: 'Figtree', radius: 12 },
  blush: { name: 'Blush', primary: '#c2185b', bg: '#fffafb', text: '#2a1520', alt: '#fbe9ef', head: 'Source Serif 4', font: 'Figtree', radius: 14 }
};
const FONTS = ['Figtree', 'Space Grotesk', 'Source Serif 4', 'Lora', 'IBM Plex Mono', 'Caveat'];
const ph = (label = 'Image', w = 800, h = 500) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9dde5"/><stop offset="1" stop-color="#b9c0cc"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="${w * .3}" cy="${h * .35}" r="${h * .1}" fill="#fff" fill-opacity=".6"/><path d="M0 ${h} L${w * .35} ${h * .55} L${w * .55} ${h * .75} L${w * .75} ${h * .45} L${w} ${h * .8} V${h}Z" fill="#fff" fill-opacity=".45"/><text x="50%" y="92%" text-anchor="middle" font-family="sans-serif" font-size="${h * .06}" fill="#5d6470">${label}</text></svg>`);
const BLOCKS = {
  nav: ['Navigation bar', () => `<header data-blk="nav" class="ts-nav"><div class="ts-wrap"><a class="ts-brand" href="index.html">My Site</a><nav class="ts-links" data-auto="nav"></nav></div></header>`],
  hero: ['Hero banner', () => `<section data-blk="hero" class="ts-hero"><div class="ts-wrap"><h1>A clear headline about what you do</h1><p class="ts-lead">One or two sentences that explain the value. Keep it short and friendly.</p><p><a class="ts-btn" href="#contact">Get in touch</a> <a class="ts-btn ts-ghost" href="#more">Learn more</a></p></div></section>`],
  split: ['Image + text', () => `<section data-blk="split" class="ts-sec"><div class="ts-wrap ts-grid ts-g2 ts-mid"><img src="${ph('Photo')}" alt="Describe the picture"><div><h2>Tell the story</h2><p>Explain a feature, a service or a bit of history. Click any text to edit it.</p><p><a class="ts-btn" href="#">Read more</a></p></div></div></section>`],
  text: ['Heading + text', () => `<section data-blk="text" class="ts-sec"><div class="ts-wrap ts-narrow"><h2>Section heading</h2><p>Write a paragraph here. Select text and use the Home tab to make it bold, add links, or change colours.</p></div></section>`],
  cols3: ['Three columns', () => `<section data-blk="cols3" class="ts-sec ts-alt"><div class="ts-wrap"><h2 class="ts-center">What we offer</h2><div class="ts-grid ts-g3">${['Fast', 'Reliable', 'Friendly'].map(t => `<div class="ts-card"><h3>${t}</h3><p>A short description of this point in a sentence or two.</p></div>`).join('')}</div></div></section>`],
  cards: ['Picture cards', () => `<section data-blk="cards" class="ts-sec"><div class="ts-wrap"><h2>Featured</h2><div class="ts-grid ts-g3">${[1, 2, 3].map(i => `<article class="ts-card ts-pic"><img src="${ph('Picture ' + i, 600, 400)}" alt=""><h3>Card title ${i}</h3><p>Supporting text for this card.</p><a href="#">View details →</a></article>`).join('')}</div></div></section>`],
  gallery: ['Gallery', () => `<section data-blk="gallery" class="ts-sec"><div class="ts-wrap"><h2>Gallery</h2><div class="ts-grid ts-g4">${[1, 2, 3, 4, 5, 6, 7, 8].map(i => `<img src="${ph('#' + i, 400, 400)}" alt="Gallery image ${i}">`).join('')}</div></div></section>`],
  quote: ['Quote', () => `<section data-blk="quote" class="ts-sec ts-alt"><div class="ts-wrap ts-narrow ts-center"><blockquote class="ts-quote">“Put a short quote or a customer’s words here.”</blockquote><p class="ts-muted">— Name, Role</p></div></section>`],
  pricing: ['Pricing', () => `<section data-blk="pricing" class="ts-sec"><div class="ts-wrap"><h2 class="ts-center">Plans</h2><div class="ts-grid ts-g3">${[['Basic', '$9'], ['Plus', '$19'], ['Pro', '$39']].map(([n, p], i) => `<div class="ts-card ${i === 1 ? 'ts-feature' : ''}"><h3>${n}</h3><p class="ts-price">${p}<small>/month</small></p><ul><li>Feature one</li><li>Feature two</li><li>Feature three</li></ul><p><a class="ts-btn ${i === 1 ? '' : 'ts-ghost'}" href="#">Choose ${n}</a></p></div>`).join('')}</div></div></section>`],
  faq: ['Questions (FAQ)', () => `<section data-blk="faq" class="ts-sec"><div class="ts-wrap ts-narrow"><h2>Common questions</h2>${['How does it work?', 'What does it cost?', 'How do I get started?'].map(q => `<details class="ts-faq"><summary>${q}</summary><p>Write the answer here.</p></details>`).join('')}</div></section>`],
  table: ['Table', () => `<section data-blk="table" class="ts-sec"><div class="ts-wrap ts-narrow"><h2>Details</h2><table class="ts-table"><thead><tr><th>Item</th><th>Detail</th><th>Price</th></tr></thead><tbody><tr><td>First</td><td>Description</td><td>$10</td></tr><tr><td>Second</td><td>Description</td><td>$20</td></tr></tbody></table></div></section>`],
  form: ['Contact form', () => `<section data-blk="form" class="ts-sec ts-alt" id="contact"><div class="ts-wrap ts-narrow"><h2>Contact us</h2><form class="ts-form" action="#" method="post"><label>Name<input name="name" type="text" required></label><label>Email<input name="email" type="email" required></label><label>Message<textarea name="message" rows="5"></textarea></label><button class="ts-btn" type="submit">Send message</button></form><p class="ts-muted">Set where this form sends in the Properties panel (form → action).</p></div></section>`],
  video: ['Video', () => `<section data-blk="video" class="ts-sec"><div class="ts-wrap ts-narrow"><div class="ts-video" data-src=""><span>Video — select this box and paste a YouTube or Vimeo link in Properties</span></div></div></section>`],
  button: ['Button', () => `<div data-blk="button" class="ts-wrap ts-center" style="padding:20px 0"><a class="ts-btn" href="#">Button text</a></div>`],
  image: ['Single image', () => `<figure data-blk="image" class="ts-wrap ts-fig"><img src="${ph('Picture')}" alt="Describe the picture"><figcaption>Caption text</figcaption></figure>`],
  divider: ['Divider', () => `<div data-blk="divider" class="ts-wrap"><hr class="ts-hr"></div>`],
  spacer: ['Spacer', () => `<div data-blk="spacer" style="height:48px"></div>`],
  footer: ['Footer', () => `<footer data-blk="footer" class="ts-foot"><div class="ts-wrap ts-grid ts-g3"><div><b>My Site</b><p>A line about who you are.</p></div><div><b>Pages</b><nav data-auto="nav" class="ts-foot-links"></nav></div><div><b>Contact</b><p>hello@example.com<br>(555) 010-0000</p></div></div><div class="ts-wrap ts-muted" style="padding-top:18px">© ${new Date().getFullYear()} My Site</div></footer>`],
  links: ['Link-in-bio buttons', () => `<section data-blk="links" class="ts-sec"><div class="ts-wrap ts-narrow ts-center"><img class="ts-avatar" src="${ph('You', 300, 300)}" alt="Profile photo"><h1>Your Name</h1><p class="ts-lead" style="margin:0 auto 1em">Creator · videos every Tuesday · say hi 👋</p><div class="ts-links-list">${['Watch my latest video', 'Listen to the podcast', 'Shop my gear list', 'Join the newsletter', 'Book a collab'].map(t => `<a class="ts-btn ts-block" href="#">${t}</a>`).join('')}</div></div></section>`],
  social: ['Social links', () => `<div data-blk="social" class="ts-wrap ts-center ts-social" style="padding:16px 24px">${['YouTube', 'Instagram', 'TikTok', 'X', 'LinkedIn', 'Twitch'].map(n => `<a href="#" class="ts-chip">${n}</a>`).join('')}</div>`],
  subscribe: ['Newsletter signup', () => `<section data-blk="subscribe" class="ts-sec ts-alt"><div class="ts-wrap ts-narrow ts-center"><h2>Get the newsletter</h2><p>One email a week with behind-the-scenes and early access. No spam.</p><form class="ts-inline" action="#" method="post"><input type="email" name="email" placeholder="you@example.com" required aria-label="Email address"><button class="ts-btn" type="submit">Subscribe</button></form><p class="ts-muted">Connect this form to your email service in Properties (form → action).</p></div></section>`],
  episodes: ['Podcast episodes', () => `<section data-blk="episodes" class="ts-sec"><div class="ts-wrap ts-narrow"><h2>Latest episodes</h2>${[3, 2, 1].map(n => `<article class="ts-ep"><span class="ts-epn">${n}</span><div><h3>Episode ${n}: An interesting title</h3><p class="ts-muted">45 min · A short description of what this episode covers.</p><audio controls preload="none" src=""></audio></div></article>`).join('')}</div></section>`],
  event: ['Event details', () => `<section data-blk="event" class="ts-sec ts-alt"><div class="ts-wrap ts-grid ts-g3 ts-center"><div><p class="ts-muted">When</p><h3>Saturday, June 6<br>7:00 PM</h3></div><div><p class="ts-muted">Where</p><h3>The Venue<br>123 Main Street</h3></div><div><p class="ts-muted">Tickets</p><h3>Free · RSVP</h3><p><a class="ts-btn" href="#rsvp">Save my spot</a></p></div></div></section>`],
  stats: ['Big numbers', () => `<section data-blk="stats" class="ts-sec"><div class="ts-wrap ts-grid ts-g3 ts-center">${[['250K', 'subscribers'], ['1.2M', 'monthly views'], ['300+', 'videos made']].map(([a, b]) => `<div><p class="ts-price">${a}</p><p class="ts-muted">${b}</p></div>`).join('')}</div></section>`],
  team: ['Team / people', () => `<section data-blk="team" class="ts-sec"><div class="ts-wrap"><h2 class="ts-center">Meet the team</h2><div class="ts-grid ts-g3 ts-center">${['Alex', 'Sam', 'Jordan'].map(n => `<div><img class="ts-avatar" src="${ph(n, 300, 300)}" alt="${n}"><h3>${n}</h3><p class="ts-muted">Role or title</p></div>`).join('')}</div></div></section>`],
  html: ['Custom HTML', () => `<div data-blk="html" class="ts-wrap"><p>Custom HTML — edit it in Code view or with “Edit HTML” in Properties.</p></div>`]
};
const BLK_ICON = { nav: 'M2 4h36v6H2z', hero: 'M2 2h36v22H2zM8 9h24M12 14h16', split: 'M2 4h17v18H2zM22 8h16M22 13h12M22 18h8', text: 'M6 5h20M6 11h28M6 16h28M6 21h18', cols3: 'M2 6h10v14H2zM15 6h10v14H15zM28 6h10v14H28z', cards: 'M2 4h10v18H2zM15 4h10v18H15zM28 4h10v18H28zM2 11h10M15 11h10M28 11h10', gallery: 'M2 2h8v10H2zM12 2h8v10h-8zM22 2h8v10h-8zM32 2h6v10h-6zM2 14h8v10H2zM12 14h8v10h-8zM22 14h8v10h-8z', quote: 'M8 8h4v6H8zM16 8h4v6h-4zM8 19h24', pricing: 'M2 5h10v17H2zM15 2h10v22H15zM28 5h10v17H28z', faq: 'M4 5h32M4 13h32M4 21h32M33 3l2 2-2 2', table: 'M2 4h36v18H2zM2 10h36M2 16h36M14 4v18M26 4v18', form: 'M6 4h28v4H6zM6 11h28v4H6zM6 18h12v4H6z', video: 'M2 4h36v18H2zM17 9l7 4-7 4z', button: 'M10 9h20v8H10z', image: 'M6 3h28v18H6zM6 16l9-7 8 6 5-3 6 5', divider: 'M2 13h36', spacer: 'M20 4v18M15 8l5-4 5 4M15 18l5 4 5-4', footer: 'M2 15h36v9H2zM6 19h8M18 19h8M30 19h4', html: 'M12 7l-7 6 7 6M28 7l7 6-7 6M23 5l-6 16', links: 'M14 3h12v6H14zM10 11h20v4H10zM10 17h20v4H10z', social: 'M8 13h.01M20 13h.01M32 13h.01M4 9h8v8H4zM16 9h8v8h-8zM28 9h8v8h-8z', subscribe: 'M4 9h22v8H4zM28 9h8v8h-8z', episodes: 'M4 5h6v6H4zM13 6h22M13 9h14M4 15h6v6H4zM13 16h22M13 19h14', event: 'M6 5h28v18H6zM6 10h28M12 3v4M28 3v4', stats: 'M4 20V12M12 20V6M20 20v-9M28 20V3M36 20v-6', team: 'M10 10a3 3 0 1 0 0-.1M20 10a3 3 0 1 0 0-.1M30 10a3 3 0 1 0 0-.1M5 21a5 5 0 0 1 10 0M15 21a5 5 0 0 1 10 0M25 21a5 5 0 0 1 10 0' };

const PAGE = (file, title, blocks, edits = {}) => { let html = blocks.map(b => BLOCKS[b][1]()).join('\n'); for (const [a, b] of Object.entries(edits)) html = html.split(a).join(b); return { id: T.uid(), file, title, html }; };
const TEMPLATES = {
  creator: { name: 'Creator link page', desc: 'One page with your photo, links, socials and newsletter — perfect for a bio link.', theme: 'blush', pages: () => [PAGE('index.html', 'Home', ['links', 'social', 'subscribe', 'footer'])] },
  portfolio: { name: 'Portfolio', desc: 'Show your work: home, projects gallery, about and contact.', theme: 'mono', pages: () => [PAGE('index.html', 'Home', ['nav', 'hero', 'cards', 'quote', 'footer'], { 'A clear headline about what you do': 'Designer, photographer & maker' }), PAGE('work.html', 'Work', ['nav', 'text', 'gallery', 'footer'], { 'Section heading': 'Selected work' }), PAGE('about.html', 'About', ['nav', 'split', 'stats', 'footer'], { 'Tell the story': 'About me' }), PAGE('contact.html', 'Contact', ['nav', 'form', 'footer'])] },
  business: { name: 'Small business', desc: 'Services, pricing, team and a contact form for a local business.', theme: 'ocean', pages: () => [PAGE('index.html', 'Home', ['nav', 'hero', 'cols3', 'split', 'quote', 'footer']), PAGE('services.html', 'Services', ['nav', 'text', 'pricing', 'faq', 'footer'], { 'Section heading': 'Our services' }), PAGE('about.html', 'About', ['nav', 'text', 'team', 'footer'], { 'Section heading': 'Our story' }), PAGE('contact.html', 'Contact', ['nav', 'form', 'footer'])] },
  podcast: { name: 'Podcast', desc: 'Episodes with players, hosts and where to listen.', theme: 'night', pages: () => [PAGE('index.html', 'Home', ['nav', 'hero', 'episodes', 'social', 'subscribe', 'footer'], { 'A clear headline about what you do': 'The show about things you care about', 'Get in touch': 'Listen now' }), PAGE('about.html', 'Hosts', ['nav', 'team', 'quote', 'footer'])] },
  event: { name: 'Event or launch', desc: 'Date, place, schedule, FAQ and RSVP on one page.', theme: 'amber', pages: () => [PAGE('index.html', 'Home', ['nav', 'hero', 'event', 'text', 'faq', 'form', 'footer'], { 'A clear headline about what you do': 'You’re invited', 'Contact us': 'RSVP', 'Send message': 'Count me in', 'Section heading': 'Schedule' })] },
  blog: { name: 'Blog / journal', desc: 'A home page of posts, a post layout and an about page.', theme: 'forest', pages: () => [PAGE('index.html', 'Home', ['nav', 'hero', 'cards', 'subscribe', 'footer'], { 'A clear headline about what you do': 'Notes from the field', 'Featured': 'Latest posts' }), PAGE('post.html', 'First post', ['nav', 'image', 'text', 'quote', 'text', 'footer'], { 'Section heading': 'My first post' }), PAGE('about.html', 'About', ['nav', 'split', 'footer'])] },
  blank: { name: 'Blank', desc: 'Start with navigation and a footer.', theme: 'amber', pages: () => [PAGE('index.html', 'Home', ['nav', 'text', 'footer'])] }
};
let S, cur = 0, host, canvas, codeEl, mode = 'design', device = 'full', selEl = null, outl = true, saved = null, syncing = false;
const pg = () => S.pages[cur];
const app = {
  id: 'web', name: 'Web Studio', noun: 'website', color: '#c98a0b',
  imports: [],
  blank: () => ({ title: 'My Site', theme: { ...PRESETS.amber }, width: 1100, pages: [{ id: T.uid(), file: 'index.html', title: 'Home', html: ['nav', 'hero', 'cols3', 'split', 'form', 'footer'].map(b => BLOCKS[b][1]()).join('\n') }] }),
  exports: [
    { label: 'Whole site (.zip)', ext: 'zip', fn: () => siteZip() },
    { label: 'This page (.html)', ext: 'html', mime: 'text/html', fn: () => pageDoc(pg(), true) }
  ],
  print: () => T.printHTML(`<style>${css('')}</style>${exportBody(pg())}`, pg().title),
  getData: () => { pull(); return S; },
  mount(h, d) {
    S = d && d.pages ? d : app.blank(); host = h; cur = 0; selEl = null; mode = 'design';
    S.theme = { ...PRESETS.amber, ...S.theme };
    host.innerHTML = `<div class="ws"><aside class="ws-left"><h4>Pages</h4><div id="wsPages"></div><button type="button" class="btn" id="wsAddPg" style="width:100%;margin:6px 0 14px;min-height:34px;padding:4px">+ Add page</button><h4>Blocks — drag or click to add</h4><div class="ws-blocks" id="wsBlocks"></div></aside>
      <div class="ws-center"><div class="ws-crumbs" id="wsCrumbs">&nbsp;</div><div class="ws-split" id="wsSplit"><div class="ws-dwrap" id="wsDwrap"><div class="ws-canvas" id="wsCanvas" contenteditable="true" spellcheck="true"></div></div><textarea class="ws-code" id="wsCode" spellcheck="false" aria-label="HTML code"></textarea></div>
      <div class="ws-views"><button type="button" data-m="design">Design</button><button type="button" data-m="split">Split</button><button type="button" data-m="code">Code</button><button type="button" data-m="preview">Preview</button><span class="grow"></span><span class="note" style="margin:0" id="wsInfo"></span></div></div>
      <aside class="ws-props" id="wsProps"></aside></div><style id="wsCss"></style>`;
    canvas = T.$('#wsCanvas'); codeEl = T.$('#wsCode');
    T.$('#wsBlocks').innerHTML = Object.entries(BLOCKS).map(([k, [n]]) => `<div class="ws-blk" draggable="true" data-b="${k}" title="Add ${n}" tabindex="0" role="button"><svg viewBox="0 0 40 26" fill="none" stroke="currentColor" stroke-width="1.6"><path d="${BLK_ICON[k]}"/></svg>${n}</div>`).join('');
    wire(); ribbon(); applyTheme(); loadPage(0); setMode('design');
  },
  unmount() { document.removeEventListener('selectionchange', selc); }
};
// Web Studio opens .html via its own Open button so Docs stays the default for .html files
app.importFile = async f => { const d = new DOMParser().parseFromString(await T.readText(f), 'text/html'); const s = app.blank(); s.title = d.title || f.name; s.pages = [{ id: T.uid(), file: 'index.html', title: d.title || 'Home', html: T.clean(d.body.innerHTML) }]; return s; };

/* ---------- theme CSS (scoped for the canvas, global for export) ---------- */
function css(scope, cq) {
  const t = S.theme, R = scope || 'body', P = scope ? scope + ' ' : '';
  const q = cq ? '@container (max-width: 720px)' : '@media (max-width: 720px)';
  return `${R}{margin:0;background:${t.bg};color:${t.text};font:17px/1.6 '${t.font}',system-ui,sans-serif}
${P}*{box-sizing:border-box}
${P}h1,${P}h2,${P}h3{font-family:'${t.head}',system-ui,sans-serif;line-height:1.15;margin:0 0 .5em;text-wrap:balance}
${P}h1{font-size:clamp(34px,5vw,56px)}${P}h2{font-size:clamp(26px,3.2vw,38px)}${P}h3{font-size:21px}
${P}p{margin:0 0 1em}${P}a{color:${t.primary}}${P}img{max-width:100%;height:auto;display:block;border-radius:${t.radius}px}
${P}.ts-wrap{max-width:${S.width || 1100}px;margin:0 auto;padding-left:24px;padding-right:24px}
${P}.ts-narrow{max-width:760px}${P}.ts-center{text-align:center}${P}.ts-muted{opacity:.7;font-size:15px}
${P}.ts-sec{padding:64px 0}${P}.ts-alt{background:${t.alt}}
${P}.ts-nav{position:sticky;top:0;z-index:5;background:${t.bg};border-bottom:1px solid ${t.text}1a}
${P}.ts-nav .ts-wrap{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:64px;flex-wrap:wrap}
${P}.ts-brand{font:800 20px '${t.head}',sans-serif;color:${t.text};text-decoration:none}
${P}.ts-links{display:flex;gap:22px;flex-wrap:wrap}${P}.ts-links a{color:${t.text};text-decoration:none;font-weight:600}${P}.ts-links a.on,${P}.ts-links a:hover{color:${t.primary}}
${P}.ts-hero{padding:96px 0 88px;background:linear-gradient(160deg,${t.alt},${t.bg})}${P}.ts-hero h1{max-width:14em}${P}.ts-lead{font-size:20px;max-width:34em;opacity:.85}
${P}.ts-btn{display:inline-block;background:${t.primary};color:#fff;padding:12px 22px;border-radius:${t.radius}px;font-weight:700;text-decoration:none;border:2px solid ${t.primary};cursor:pointer;font-size:16px;font-family:inherit}
${P}.ts-ghost{background:transparent;color:${t.primary}}
${P}.ts-grid{display:grid;gap:28px}${P}.ts-g2{grid-template-columns:repeat(2,minmax(0,1fr))}${P}.ts-g3{grid-template-columns:repeat(3,minmax(0,1fr))}${P}.ts-g4{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}${P}.ts-mid{align-items:center}
${P}.ts-card{background:${t.bg};border:1px solid ${t.text}1f;border-radius:${t.radius}px;padding:24px}${P}.ts-alt .ts-card{border-color:transparent}
${P}.ts-pic{padding:0;overflow:hidden}${P}.ts-pic img{border-radius:0;width:100%;aspect-ratio:3/2;object-fit:cover}${P}.ts-pic h3,${P}.ts-pic p,${P}.ts-pic a{margin-left:20px;margin-right:20px}${P}.ts-pic h3{margin-top:16px}${P}.ts-pic>a{display:block;margin-bottom:20px;font-weight:700;text-decoration:none}
${P}.ts-feature{border:2px solid ${t.primary}}${P}.ts-price{font:800 40px '${t.head}',sans-serif}${P}.ts-price small{font-size:15px;opacity:.6}
${P}.ts-quote{font:600 clamp(22px,2.6vw,30px)/1.35 '${t.head}',sans-serif;margin:0 0 12px}
${P}.ts-faq{border-bottom:1px solid ${t.text}22;padding:14px 0}${P}.ts-faq summary{font-weight:700;cursor:pointer;font-size:18px}${P}.ts-faq p{margin:10px 0 0}
${P}.ts-table{width:100%;border-collapse:collapse}${P}.ts-table th,${P}.ts-table td{text-align:left;padding:10px 12px;border-bottom:1px solid ${t.text}22}${P}.ts-table th{background:${t.alt}}
${P}.ts-form{display:grid;gap:14px}${P}.ts-form label{display:grid;gap:4px;font-weight:600}${P}.ts-form input,${P}.ts-form textarea{font:inherit;padding:11px 12px;border:1px solid ${t.text}33;border-radius:${Math.min(t.radius, 8)}px;background:${t.bg};color:${t.text}}
${P}.ts-video{aspect-ratio:16/9;background:#0002;border-radius:${t.radius}px;display:grid;place-items:center;text-align:center;padding:20px;overflow:hidden}${P}.ts-video iframe{width:100%;height:100%;border:0}
${P}.ts-fig{margin:32px auto}${P}.ts-fig figcaption{text-align:center;opacity:.7;font-size:14px;margin-top:8px}
${P}.ts-hr{border:0;border-top:1px solid ${t.text}22;margin:32px 0}
${P}.ts-avatar{width:120px;height:120px;border-radius:50%;object-fit:cover;margin:0 auto 14px}
${P}.ts-links-list{display:grid;gap:12px;max-width:520px;margin:20px auto 0}${P}.ts-block{display:block;text-align:center;padding:16px 22px;font-size:17px}
${P}.ts-social{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}${P}.ts-chip{padding:8px 16px;border-radius:99px;border:1.5px solid ${t.primary};color:${t.primary};text-decoration:none;font-weight:700;font-size:15px}
${P}.ts-inline{display:flex;gap:10px;max-width:520px;margin:0 auto 10px;flex-wrap:wrap}${P}.ts-inline input{flex:1;min-width:200px;font:inherit;padding:12px 14px;border:1px solid ${t.text}33;border-radius:${Math.min(t.radius, 10)}px;background:${t.bg};color:${t.text}}
${P}.ts-ep{display:grid;grid-template-columns:56px minmax(0,1fr);gap:16px;padding:18px 0;border-bottom:1px solid ${t.text}1a}${P}.ts-epn{width:56px;height:56px;border-radius:${t.radius}px;background:${t.primary};color:#fff;display:grid;place-items:center;font:800 22px '${t.head}',sans-serif}${P}.ts-ep audio{width:100%;margin-top:4px}
${P}.ts-foot{background:${t.text};color:${t.bg};padding:48px 0 28px;font-size:15px}${P}.ts-foot a{color:${t.bg}}${P}.ts-foot-links{display:grid;gap:4px}
${q}{${P}.ts-g2,${P}.ts-g3{grid-template-columns:1fr}${P}.ts-g4{grid-template-columns:repeat(2,minmax(0,1fr))}${P}.ts-sec{padding:44px 0}${P}.ts-hero{padding:64px 0}}`;
}
function applyTheme() { T.$('#wsCss').textContent = css('.ws-canvas', true); canvas.style.background = S.theme.bg; T.$('#wsInfo').textContent = `${S.pages.length} page(s) · ${pg()?.file || ''}`; }

/* ---------- pages ---------- */
function navLinks(curFile) { return S.pages.map(p => `<a href="${T.esc(p.file)}"${p.file === curFile ? ' class="on"' : ''}>${T.esc(p.title)}</a>`).join(''); }
function fillNav(root, file) { root.querySelectorAll('[data-auto=nav]').forEach(n => n.innerHTML = navLinks(file)); root.querySelectorAll('.ts-brand').forEach(b => { if (b.textContent === 'My Site' && S.title !== 'My Site') b.textContent = S.title; }); }
function loadPage(i) {
  if (canvas.innerHTML) pull();
  cur = i; selEl = null; canvas.innerHTML = T.clean(pg().html); fillNav(canvas, pg().file);
  drawPages(); props(); crumbs(); applyTheme(); pushCode(); if (mode === 'preview') preview();
}
function drawPages() {
  T.$('#wsPages').innerHTML = S.pages.map((p, i) => `<button type="button" class="ws-pg ${i === cur ? 'on' : ''}" data-i="${i}"><span class="t"></span><small>${T.esc(p.file)}</small></button>`).join('');
  T.$$('#wsPages .t').forEach((t, i) => t.textContent = S.pages[i].title);
}
function serialize() {
  const c = canvas.cloneNode(true);
  c.querySelectorAll('.ws-on,.ws-drop').forEach(e => { e.classList.remove('ws-on', 'ws-drop'); if (!e.className) e.removeAttribute('class'); });
  c.querySelectorAll('[contenteditable]').forEach(e => e.removeAttribute('contenteditable'));
  return c.innerHTML;
}
function pull() { if (!canvas || syncing) return; if (mode === 'code' && document.activeElement === codeEl) fromCode(); const p = pg(); if (p) p.html = serialize(); }
const changed = () => { pull(); T.changed(); if (mode === 'split' && document.activeElement !== codeEl) pushCodeSoon(); };
async function pageDialog(p) {
  const isNew = !p; p = p || { id: T.uid(), title: 'New page', file: 'page' + (S.pages.length + 1) + '.html', html: '' };
  const r = await T.modal({ title: isNew ? 'Add page' : 'Page settings', body: `<div class="field"><label>Page title (shown in navigation)</label><input name="t" value="${T.esc(p.title)}"></div><div class="field"><label>File name</label><input name="f" value="${T.esc(p.file)}"></div>${isNew ? `<div class="field"><label>Start from</label><select name="tpl"><option value="basic">Navigation, heading and footer</option><option value="copy">A copy of the current page</option><option value="blank">Blank</option></select></div>` : ''}`, buttons: [...(isNew || S.pages.length < 2 ? [] : [{ label: 'Delete page', value: 'del', danger: true }]), { label: 'Cancel', value: null }, { label: isNew ? 'Add' : 'Save', value: 1, pri: true }] });
  if (!r) return;
  if (r.value === 'del') { if (!await T.confirm('Delete page', `Delete ${p.file}?`, 'Delete', true)) return; S.pages = S.pages.filter(x => x !== p); canvas.innerHTML = ''; loadPage(0); T.changed(); return; }
  let f = (r.f || '').trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-'); if (!f.endsWith('.html')) f += '.html';
  if (S.pages.some(x => x !== p && x.file === f)) return T.toast('Another page already uses ' + f);
  p.title = r.t.trim() || 'Untitled'; p.file = f;
  if (isNew) { pull(); p.html = r.tpl === 'copy' ? pg().html : r.tpl === 'blank' ? '' : [BLOCKS.nav[1](), `<section data-blk="text" class="ts-sec"><div class="ts-wrap ts-narrow"><h1>${T.esc(p.title)}</h1><p>Start writing this page.</p></div></section>`, BLOCKS.footer[1]()].join('\n'); S.pages.push(p); canvas.innerHTML = ''; loadPage(S.pages.length - 1); }
  else { fillNav(canvas, pg().file); drawPages(); }
  T.changed();
}

/* ---------- design view interaction ---------- */
function selc() { const s = getSelection(); if (s.rangeCount && canvas && canvas.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); }
function wire() {
  document.addEventListener('selectionchange', selc);
  T.$('#wsAddPg').onclick = () => pageDialog();
  T.$('#wsPages').onclick = e => { const b = e.target.closest('.ws-pg'); if (b && +b.dataset.i !== cur) loadPage(+b.dataset.i); };
  T.$('#wsPages').ondblclick = e => { const b = e.target.closest('.ws-pg'); if (b) pageDialog(S.pages[+b.dataset.i]); };
  T.$('.ws-views').onclick = e => { const b = e.target.closest('[data-m]'); if (b) setMode(b.dataset.m); };
  const bl = T.$('#wsBlocks');
  bl.onclick = e => { const b = e.target.closest('[data-b]'); if (b) addBlock(b.dataset.b); };
  bl.onkeydown = e => { const b = e.target.closest('[data-b]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); addBlock(b.dataset.b); } };
  bl.ondragstart = e => { const b = e.target.closest('[data-b]'); if (b) { e.dataTransfer.setData('text/x-ws-block', b.dataset.b); e.dataTransfer.effectAllowed = 'copy'; } };
  let dropT = null;
  const target = e => { const kids = [...canvas.children]; let before = null; for (const k of kids) { const r = k.getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { before = k; break; } } return before; };
  canvas.addEventListener('dragover', e => { if (![...e.dataTransfer.types].includes('text/x-ws-block')) return; e.preventDefault(); dropT?.classList.remove('ws-drop'); dropT = target(e); dropT?.classList.add('ws-drop'); });
  canvas.addEventListener('dragleave', () => { dropT?.classList.remove('ws-drop'); });
  canvas.addEventListener('drop', async e => {
    const b = e.dataTransfer.getData('text/x-ws-block'); dropT?.classList.remove('ws-drop');
    if (b) { e.preventDefault(); e.stopPropagation(); addBlock(b, target(e)); return; }
    const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); e.stopPropagation(); const img = e.target.closest('img'); const u = await T.readURL(f); if (img && canvas.contains(img)) { img.src = u; } else { document.execCommand('insertImage', false, u); } changed(); }
  });
  canvas.addEventListener('click', e => { if (e.target.closest('a,button,summary')) e.preventDefault(); const el = e.target === canvas ? null : e.target; select(el); });
  canvas.addEventListener('input', () => { changed(); });
  canvas.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cmd('link'); } if (e.key === 'Escape') select(null); });
  canvas.addEventListener('paste', e => { const img = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (img) { e.preventDefault(); T.readURL(img).then(u => { document.execCommand('insertImage', false, u); changed(); }); return; } const h = e.clipboardData.getData('text/html'); if (h) { e.preventDefault(); document.execCommand('insertHTML', false, T.clean(h)); } });
  canvas.addEventListener('submit', e => e.preventDefault());
  T.$('#wsDwrap').addEventListener('scroll', positionTool);
  codeEl.addEventListener('input', T.debounce(() => { if (mode === 'split') fromCode(); }, 500));
  codeEl.addEventListener('blur', () => { if (mode === 'split' || mode === 'code') fromCode(); });
  codeEl.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const s = codeEl.selectionStart; codeEl.setRangeText('  ', s, codeEl.selectionEnd, 'end'); } });
  T.$('#wsCrumbs').onclick = e => { const a = e.target.closest('[data-k]'); if (a) { let el = selEl; for (let i = 0; i < +a.dataset.k; i++) el = el.parentElement; select(el); } };
}
function select(el) {
  canvas.querySelectorAll('.ws-on').forEach(x => { x.classList.remove('ws-on'); if (!x.className) x.removeAttribute('class'); });
  selEl = el && canvas.contains(el) && el !== canvas ? el : null;
  if (selEl) selEl.classList.add('ws-on');
  crumbs(); props(); positionTool();
}
function blockOf(el) { let b = el; while (b && b.parentElement !== canvas) b = b.parentElement; return b && b.parentElement === canvas ? b : null; }
function positionTool() {
  T.$('.ws-tool')?.remove(); const blk = selEl && blockOf(selEl); if (!blk || mode === 'code' || mode === 'preview') return;
  const wrap = T.$('#wsDwrap'); const r = blk.getBoundingClientRect(), w = wrap.getBoundingClientRect();
  const t = document.createElement('div'); t.className = 'ws-tool'; t.contentEditable = 'false';
  t.innerHTML = `<button type="button" data-t="up" title="Move block up">↑</button><button type="button" data-t="down" title="Move block down">↓</button><button type="button" data-t="dup" title="Duplicate block">Copy</button><button type="button" data-t="del" title="Delete block">Delete</button>`;
  t.style.top = Math.max(0, r.top - w.top + wrap.scrollTop + 4) + 'px'; t.style.right = Math.max(4, w.right - r.right + 4) + 'px';
  t.onmousedown = e => e.preventDefault();
  t.onclick = e => { const a = e.target.closest('[data-t]')?.dataset.t; if (!a) return;
    if (a === 'up' && blk.previousElementSibling) blk.previousElementSibling.before(blk);
    if (a === 'down' && blk.nextElementSibling) blk.nextElementSibling.after(blk);
    if (a === 'dup') { const c = blk.cloneNode(true); c.classList.remove('ws-on'); c.querySelectorAll('.ws-on').forEach(x => x.classList.remove('ws-on')); blk.after(c); }
    if (a === 'del') { blk.remove(); select(null); changed(); return; }
    changed(); positionTool(); blk.scrollIntoView({ block: 'nearest' }); };
  wrap.style.position = 'relative'; wrap.appendChild(t);
}
function crumbs() {
  const c = T.$('#wsCrumbs'); if (!selEl) { c.innerHTML = 'body'; return; }
  const chain = []; let el = selEl; while (el && el !== canvas) { chain.push(el); el = el.parentElement; }
  c.innerHTML = 'body › ' + chain.reverse().map((e, i, a) => `<a data-k="${a.length - 1 - i}">${e.tagName.toLowerCase()}${e.id ? '#' + T.esc(e.id) : ''}${[...e.classList].filter(x => !x.startsWith('ws-')).slice(0, 2).map(x => '.' + T.esc(x)).join('')}</a>`).join(' › ');
}
function addBlock(b, before) {
  const tmp = document.createElement('div'); tmp.innerHTML = BLOCKS[b][1](); const el = tmp.firstElementChild;
  if (before === undefined) { const blk = selEl && blockOf(selEl); before = blk ? blk.nextElementSibling : null; if (!blk && b !== 'footer') { const foot = [...canvas.children].reverse().find(x => x.matches('footer,[data-blk=footer]')); if (foot) before = foot; } }
  if (before) canvas.insertBefore(el, before); else canvas.appendChild(el);
  fillNav(el.parentElement ? canvas : el, pg().file);
  select(el.querySelector('h1,h2,h3,p') || el); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); changed();
}

/* ---------- properties panel ---------- */
const rgbHex = c => { const m = (c || '').match(/(\d+)\D+(\d+)\D+(\d+)/); return m ? '#' + [m[1], m[2], m[3]].map(n => (+n).toString(16).padStart(2, '0')).join('') : (c && c[0] === '#' ? c : ''); };
function props() {
  const p = T.$('#wsProps'); const el = selEl;
  if (!el) { p.innerHTML = `<h4>Site</h4><div class="field"><label>Site name</label><input id="pTitle" value="${T.esc(S.title)}"></div><h4>This page</h4><div class="field"><label>Title</label><input id="pPgT" value="${T.esc(pg().title)}"></div><div class="field"><label>File</label><input value="${T.esc(pg().file)}" readonly></div><button type="button" class="btn" id="pPgS" style="width:100%">Page settings…</button><p class="note">Click anything on the page to edit its properties. Drag blocks from the left. The breadcrumb bar above the page selects parent elements.</p>`;
    T.$('#pTitle').onchange = e => { S.title = e.target.value; canvas.querySelectorAll('.ts-brand').forEach(b => b.textContent = S.title); changed(); };
    T.$('#pPgT').onchange = e => { pg().title = e.target.value || 'Untitled'; fillNav(canvas, pg().file); drawPages(); changed(); };
    T.$('#pPgS').onclick = () => pageDialog(pg()); return; }
  const cs = getComputedStyle(el), tag = el.tagName.toLowerCase(), st = el.style;
  const f = (lbl, id, val, type = 'text', extra = '') => `<div class="field"><label for="${id}">${lbl}</label><input id="${id}" type="${type}" value="${T.esc(val)}" ${extra}></div>`;
  let h = `<h4>${tag.toUpperCase()} element</h4>`;
  if (tag === 'a') h += f('Link address', 'pHref', el.getAttribute('href') || '') + `<label><input type="checkbox" id="pNew" ${el.target === '_blank' ? 'checked' : ''}> Open in new tab</label>` + `<div class="field"><label>Link to page</label><select id="pPgLink"><option value="">Choose…</option>${S.pages.map(x => `<option>${T.esc(x.file)}</option>`).join('')}</select></div>`;
  if (tag === 'img') h += `<button type="button" class="btn pri" id="pImg" style="width:100%;margin:6px 0">Replace picture…</button>` + f('Alt text (describe it)', 'pAlt', el.getAttribute('alt') || '') + f('Width (px or %)', 'pW', st.width || '');
  if (el.matches('.ts-video')) h += f('YouTube or Vimeo link', 'pVid', el.dataset.src || '');
  if (tag === 'form') h += f('Send to (form action URL)', 'pAct', el.getAttribute('action') || '') + `<div class="field"><label>Method</label><select id="pMeth"><option ${el.method === 'post' ? 'selected' : ''}>post</option><option ${el.method === 'get' ? 'selected' : ''}>get</option></select></div>`;
  if (/^(input|textarea|select)$/.test(tag)) h += f('Field name', 'pName', el.name || '') + f('Placeholder', 'pPh', el.placeholder || '');
  h += `<h4>Style</h4><div class="row2"><div class="field"><label>Text</label><input type="color" id="pFg" value="${rgbHex(cs.color) || '#000000'}"></div><div class="field"><label>Background</label><input type="color" id="pBg" value="${rgbHex(st.backgroundColor) || '#ffffff'}"></div></div>
    <div class="row2">${f('Font size', 'pFs', parseInt(cs.fontSize) || '', 'number', 'min="8" max="160"')}<div class="field"><label>Align</label><select id="pAl"><option value="">—</option>${['left', 'center', 'right'].map(a => `<option ${st.textAlign === a ? 'selected' : ''}>${a}</option>`).join('')}</select></div></div>
    <div class="row2">${f('Padding', 'pPad', st.padding || '', 'text', 'placeholder="e.g. 20px"')}${f('Margin', 'pMar', st.margin || '', 'text', 'placeholder="e.g. 0 auto"')}</div>
    <div class="row2">${f('Corner radius', 'pRad', st.borderRadius || '', 'text', 'placeholder="8px"')}${f('Max width', 'pMax', st.maxWidth || '', 'text', 'placeholder="600px"')}</div>
    <button type="button" class="btn" id="pBgImg" style="width:100%;margin:4px 0">Background picture…</button><button type="button" class="btn" id="pClr" style="width:100%;margin:4px 0">Clear background</button>
    <h4>Attributes</h4><div class="row2">${f('ID (anchor)', 'pId', el.id || '')}${f('Classes', 'pCls', [...el.classList].filter(c => !c.startsWith('ws-')).join(' '))}</div>
    <h4>HTML</h4><div class="field"><textarea id="pHtml" style="min-height:110px"></textarea></div><div class="row2"><button type="button" class="btn" id="pApply">Apply HTML</button><button type="button" class="btn danger" id="pDel">Delete</button></div>`;
  p.innerHTML = h; T.$('#pHtml').value = (() => { const c = el.cloneNode(true); c.classList.remove('ws-on'); if (!c.className) c.removeAttribute('class'); return c.outerHTML; })();
  const on = (id, ev, fn) => { const x = T.$('#' + id); if (x) x.addEventListener(ev, e => { fn(e.target); changed(); }); };
  on('pHref', 'change', x => el.setAttribute('href', x.value)); on('pNew', 'change', x => { if (x.checked) { el.target = '_blank'; el.rel = 'noopener'; } else { el.removeAttribute('target'); el.removeAttribute('rel'); } });
  on('pPgLink', 'change', x => { if (x.value) { el.setAttribute('href', x.value); T.$('#pHref').value = x.value; } });
  on('pAlt', 'change', x => el.setAttribute('alt', x.value)); on('pW', 'change', x => { st.width = /^\d+$/.test(x.value) ? x.value + 'px' : x.value; });
  on('pVid', 'change', x => { el.dataset.src = x.value.trim(); el.querySelector('span') && (el.querySelector('span').textContent = x.value ? 'Video: ' + x.value + ' (plays on the published page)' : 'Video — paste a YouTube or Vimeo link in Properties'); });
  on('pAct', 'change', x => el.setAttribute('action', x.value)); on('pMeth', 'change', x => el.setAttribute('method', x.value));
  on('pName', 'change', x => el.setAttribute('name', x.value)); on('pPh', 'change', x => el.setAttribute('placeholder', x.value));
  on('pFg', 'input', x => st.color = x.value); on('pBg', 'input', x => st.backgroundColor = x.value);
  on('pFs', 'change', x => st.fontSize = x.value ? x.value + 'px' : ''); on('pAl', 'change', x => st.textAlign = x.value);
  on('pPad', 'change', x => st.padding = x.value); on('pMar', 'change', x => st.margin = x.value); on('pRad', 'change', x => st.borderRadius = x.value); on('pMax', 'change', x => st.maxWidth = x.value);
  on('pId', 'change', x => { if (x.value) el.id = x.value.replace(/\s+/g, '-'); else el.removeAttribute('id'); });
  on('pCls', 'change', x => { el.className = x.value + ' ws-on'; });
  T.$('#pClr').onclick = () => { st.background = ''; st.backgroundColor = ''; st.backgroundImage = ''; changed(); props(); };
  T.$('#pImg') && (T.$('#pImg').onclick = async () => { const fl = await T.pick('image/*'); if (fl) { el.src = await T.readURL(fl); changed(); } });
  T.$('#pBgImg').onclick = async () => { const fl = await T.pick('image/*'); if (!fl) return; st.backgroundImage = `url("${await T.readURL(fl)}")`; st.backgroundSize = 'cover'; st.backgroundPosition = 'center'; changed(); };
  T.$('#pApply').onclick = () => { const tmp = document.createElement('div'); tmp.innerHTML = T.clean(T.$('#pHtml').value); const n = tmp.firstElementChild; if (!n) return T.toast('That HTML has no element in it'); el.replaceWith(...tmp.childNodes); select(n); changed(); };
  T.$('#pDel').onclick = () => { el.remove(); select(null); changed(); };
}

/* ---------- views ---------- */
function setMode(m) {
  if (mode === 'code' || mode === 'split') fromCode();
  if (mode === 'preview') T.$('#wsPrev')?.remove();
  mode = m; const sp = T.$('#wsSplit'), dw = T.$('#wsDwrap');
  T.$$('.ws-views [data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  sp.classList.toggle('split', m === 'split'); dw.style.display = m === 'code' ? 'none' : ''; codeEl.style.display = m === 'design' || m === 'preview' ? 'none' : '';
  canvas.contentEditable = m === 'preview' ? 'false' : 'true';
  if (m === 'code' || m === 'split') pushCode();
  if (m === 'preview') preview();
  positionTool(); deviceWidth();
}
function deviceWidth() { const w = { full: '', tablet: '820px', phone: '390px' }[device]; canvas.style.maxWidth = w; const pv = T.$('#wsPrevCanvas'); if (pv) pv.style.maxWidth = w; }
function pushCode() { if (!codeEl || document.activeElement === codeEl) return; pull(); codeEl.value = pretty(pg().html); }
const pushCodeSoon = T.debounce(pushCode, 400);
function fromCode() { if (!codeEl || codeEl.style.display === 'none') return; const v = codeEl.value; if (pretty(pg().html) === v) return; syncing = true; canvas.innerHTML = T.clean(v); fillNav(canvas, pg().file); syncing = false; pg().html = serialize(); selEl = null; props(); crumbs(); T.changed(); }
function preview() {
  pull(); const dw = T.$('#wsDwrap'); T.$('#wsPrev')?.remove();
  const box = document.createElement('div'); box.id = 'wsPrev'; box.className = 'ws-prev'; box.style.cssText = 'position:absolute;inset:0;z-index:30';
  box.innerHTML = `<div class="ws-canvas" id="wsPrevCanvas"></div>`; dw.style.position = 'relative'; dw.appendChild(box);
  const pc = T.$('#wsPrevCanvas'); pc.innerHTML = exportBody(pg(), true); pc.style.background = S.theme.bg; deviceWidth();
  pc.onclick = e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); const href = a.getAttribute('href') || ''; const i = S.pages.findIndex(p => p.file === href); if (i >= 0) { canvas.innerHTML = ''; loadPage(i); preview(); } else if (href.startsWith('#')) { pc.querySelector(href)?.scrollIntoView({ behavior: 'smooth' }); } else if (/^https?:/.test(href)) T.toast('External link: ' + href); };
  pc.addEventListener('submit', e => { e.preventDefault(); T.toast('Form submitted (preview only)'); });
}
const BLOCK_TAGS = /^(HEADER|FOOTER|NAV|MAIN|SECTION|ARTICLE|ASIDE|DIV|FORM|TABLE|THEAD|TBODY|TR|UL|OL|FIGURE|DETAILS|BLOCKQUOTE)$/;
function pretty(html) {
  const d = document.createElement('div'); d.innerHTML = html;
  const walk = (n, ind) => { let o = ''; for (const c of n.childNodes) {
    if (c.nodeType === 3) { const t = c.nodeValue.trim(); if (t) o += ind + T.esc(t) + '\n'; continue; }
    if (c.nodeType !== 1) continue;
    const hasBlockKids = [...c.children].some(k => BLOCK_TAGS.test(k.tagName) || /^(H[1-6]|P|LI|IMG|A|LABEL|FIGCAPTION|SUMMARY|HR|INPUT|TEXTAREA|BUTTON|TD|TH)$/.test(k.tagName));
    if (BLOCK_TAGS.test(c.tagName) && hasBlockKids) { const sh = c.cloneNode(false); const outer = sh.outerHTML; const cut = outer.lastIndexOf('</'); o += ind + outer.slice(0, cut) + '\n' + walk(c, ind + '  ') + ind + outer.slice(cut) + '\n'; }
    else o += ind + c.outerHTML + '\n'; }
    return o; };
  return walk(d, '').trimEnd() + '\n';
}

/* ---------- export ---------- */
function videoEmbed(u) { let m; if ((m = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/.exec(u))) return 'https://www.youtube.com/embed/' + m[1]; if ((m = /vimeo\.com\/(\d+)/.exec(u))) return 'https://player.vimeo.com/video/' + m[1]; return /^https:/.test(u) ? u : ''; }
function exportBody(p, forPreview) {
  const d = document.createElement('div'); d.innerHTML = p === pg() ? serialize() : p.html; fillNav(d, p.file);
  d.querySelectorAll('[data-blk]').forEach(e => e.removeAttribute('data-blk')); d.querySelectorAll('[data-auto]').forEach(e => e.removeAttribute('data-auto'));
  d.querySelectorAll('.ts-video').forEach(v => { const src = videoEmbed(v.dataset.src || ''); v.removeAttribute('data-src'); if (src && !forPreview) v.innerHTML = `<iframe src="${T.esc(src)}" title="Video" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`; else if (src) v.innerHTML = `<span>▶ Video plays on the published page</span>`; else v.remove(); });
  return d.innerHTML;
}
function fontsLink() { const fams = [...new Set([S.theme.font, S.theme.head])].map(f => 'family=' + f.replace(/ /g, '+') + ':wght@400;600;700;800').join('&'); return `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fams}&display=swap">`; }
function pageDoc(p, inline) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${T.esc(p.title)} · ${T.esc(S.title)}</title>
  <meta name="generator" content="Tessera Web Studio">
  ${fontsLink()}
  ${inline ? `<style>\n${css('', false)}\n</style>` : '<link rel="stylesheet" href="style.css">'}
</head>
<body>
${pretty(exportBody(p))}</body>
</html>
`;
}
async function siteZip() {
  pull(); const JSZip = await T.lib('jszip'); const z = new JSZip();
  S.pages.forEach(p => z.file(p.file, pageDoc(p, false)));
  z.file('style.css', css('', false));
  z.file('README.txt', `${S.title}\n\nMade with Tessera Web Studio.\nUpload every file in this folder to any web host (GitHub Pages, Netlify, your own server).\nindex.html is the home page.\n`);
  return z.generateAsync({ type: 'blob' });
}

/* ---------- ribbon ---------- */
function restore() { if (mode === 'preview' || mode === 'code') return false; canvas.focus(); if (saved && canvas.contains(saved.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } return true; }
function ex(c, v = null) { if (!restore()) return; document.execCommand(c, false, v); changed(); }
function ribbon() {
  T.ribbon([
    { name: 'Home', html: T.grp('Undo', [T.ri('undo', 'Undo', I.undo), T.ri('redo', 'Redo', I.redo)]) +
      T.grp('Format', [`<select class="rsel" data-cmd="block" title="Paragraph style"><option value="">Style</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="p">Paragraph</option><option value="blockquote">Quote</option><option value="pre">Preformatted</option></select>`, T.ri('bold', 'Bold', '<b style="font-family:serif">B</b>'), T.ri('italic', 'Italic', '<i style="font-family:serif;font-weight:700">I</i>'), T.ri('underline', 'Underline', '<u style="font-family:serif;font-weight:700">U</u>'), `<label class="rcolor" title="Text colour"><input type="color" data-cmd="foreColor" value="#b7790a"></label>`, T.ri('removeFormat', 'Clear formatting', '<span style="font-weight:700">T<sub>x</sub></span>')]) +
      T.grp('Paragraph', [T.ri('insertUnorderedList', 'Bullets', I.ul), T.ri('insertOrderedList', 'Numbering', I.ol), T.ri('justifyLeft', 'Left', I.al), T.ri('justifyCenter', 'Center', I.ac), T.ri('justifyRight', 'Right', I.ar)]) +
      T.grp('Links', [T.rb('link', 'Link', I.link), T.rb('unlink', 'Unlink')]) },
    { name: 'Insert', html: T.grp('Common', ['hero', 'text', 'split', 'cols3', 'cards', 'form', 'footer'].map(b => T.rb('blk', BLOCKS[b][0], '', { val: b }))) + T.grp('More', ['gallery', 'pricing', 'faq', 'quote', 'table', 'video', 'button', 'image', 'divider', 'spacer', 'html'].map(b => T.rb('blk', BLOCKS[b][0], '', { val: b }))) + T.grp('Inline', [T.rb('img', 'Picture here', I.image), T.rb('btn', 'Button here')]) },
    { name: 'Design', html: T.grp('Themes', Object.entries(PRESETS).map(([k, t]) => `<button type="button" class="rb" data-cmd="preset" data-val="${k}" title="${t.name}"><span style="display:inline-block;width:22px;height:16px;border-radius:3px;background:${t.bg};border:1px solid #8884;box-shadow:inset -9px 0 ${t.primary}"></span>${t.name}</button>`)) +
      T.grp('Colours', [['primary', 'Brand'], ['bg', 'Page'], ['text', 'Text'], ['alt', 'Band']].map(([k, l]) => `<label class="rcolor" title="${l} colour" style="gap:4px"><input type="color" data-cmd="tc" data-k="${k}" value="${S.theme[k]}"><span style="font-size:12px">${l}</span></label>`)) +
      T.grp('Fonts', [`<select class="rsel" data-cmd="thead" title="Heading font">${FONTS.map(f => `<option ${f === S.theme.head ? 'selected' : ''}>${f}</option>`).join('')}</select>`, `<select class="rsel" data-cmd="tfont" title="Body font">${FONTS.map(f => `<option ${f === S.theme.font ? 'selected' : ''}>${f}</option>`).join('')}</select>`]) +
      T.grp('Shape', [`<select class="rsel" data-cmd="trad" title="Corner roundness">${[0, 4, 8, 10, 14, 20].map(r => `<option value="${r}" ${r == S.theme.radius ? 'selected' : ''}>Corners ${r}px</option>`).join('')}</select>`, `<select class="rsel" data-cmd="twidth" title="Content width">${[900, 1000, 1100, 1240, 1400].map(w => `<option value="${w}" ${w == S.width ? 'selected' : ''}>Width ${w}px</option>`).join('')}</select>`]) },
    { name: 'Site', html: T.grp('Pages', [T.rb('addpg', 'Add page', I.plus, { big: true }), T.rb('pgset', 'Page settings'), T.rb('pgup', 'Move page up', I.up), T.rb('home', 'Make home page')]) + T.grp('Publish', [T.rb('file:exp0', 'Download site (.zip)', I.save, { big: true }), T.rb('file:exp1', 'Download page (.html)', I.save, { big: true }), T.rb('copyhtml', 'Copy page HTML', I.copy, { big: true })]) + T.grp('Import', [T.rb('imp', 'Import HTML page', I.open, { big: true })]) },
    { name: 'View', html: T.grp('Views', [T.rb('mode', 'Design', '', { val: 'design' }), T.rb('mode', 'Split', '', { val: 'split' }), T.rb('mode', 'Code', I.code, { val: 'code' }), T.rb('mode', 'Preview', I.play, { val: 'preview' })]) + T.grp('Device', [T.rb('dev', 'Desktop', '', { val: 'full' }), T.rb('dev', 'Tablet', '', { val: 'tablet' }), T.rb('dev', 'Phone', '', { val: 'phone' })]) + T.grp('Guides', [T.rb('outl', 'Block outlines')]) }
  ], cmd);
  canvas.classList.toggle('outl', outl);
}
async function cmd(c, v, b) {
  const direct = ['undo', 'redo', 'bold', 'italic', 'underline', 'removeFormat', 'insertUnorderedList', 'insertOrderedList', 'justifyLeft', 'justifyCenter', 'justifyRight', 'unlink'];
  if (direct.includes(c)) return ex(c);
  switch (c) {
    case 'foreColor': return ex('foreColor', v);
    case 'block': if (v) ex('formatBlock', v); b.value = ''; return;
    case 'link': { const u = await T.ask('Insert link', 'Address — a web link, a page file like about.html, or #section-id', 'https://'); if (u) ex('createLink', u); return; }
    case 'blk': return addBlock(v);
    case 'img': { const f = await T.pick('image/*'); if (f) ex('insertImage', await T.readURL(f)); return; }
    case 'btn': return ex('insertHTML', '<a class="ts-btn" href="#">Button</a>&nbsp;');
    case 'preset': S.theme = { ...PRESETS[v] }; applyTheme(); ribbon(); T.$$('#ribbon .rtab')[3]?.click(); return changed();
    case 'tc': S.theme[b.dataset.k] = v; applyTheme(); return changed();
    case 'thead': S.theme.head = v; applyTheme(); return changed();
    case 'tfont': S.theme.font = v; applyTheme(); return changed();
    case 'trad': S.theme.radius = +v; applyTheme(); return changed();
    case 'twidth': S.width = +v; applyTheme(); return changed();
    case 'addpg': return pageDialog();
    case 'pgset': return pageDialog(pg());
    case 'pgup': if (cur > 0) { pull(); [S.pages[cur - 1], S.pages[cur]] = [S.pages[cur], S.pages[cur - 1]]; cur--; fillNav(canvas, pg().file); drawPages(); changed(); } return;
    case 'home': { pull(); const p = pg(); if (p.file === 'index.html' && cur === 0) return T.toast('This is already the home page'); const old = S.pages.find(x => x.file === 'index.html'); if (old && old !== p) { let n = 'old-home.html', i = 2; while (S.pages.some(x => x.file === n)) n = 'old-home-' + i++ + '.html'; old.file = n; } p.file = 'index.html'; S.pages.splice(cur, 1); S.pages.unshift(p); cur = 0; fillNav(canvas, p.file); drawPages(); applyTheme(); changed(); return T.toast(p.title + ' is now the home page (index.html)'); }
    case 'copyhtml': { const html = pageDoc(pg(), true); try { await navigator.clipboard.writeText(html); T.toast('Page HTML copied'); } catch (e) { T.modal({ title: 'Page HTML', body: `<div class="field"><textarea style="min-height:320px" readonly>${T.esc(html)}</textarea></div>`, wide: true }); } return; }
    case 'imp': { const f = await T.pick('.html,.htm'); if (!f) return; const d = new DOMParser().parseFromString(await T.readText(f), 'text/html'); pull(); let name = f.name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-'); while (S.pages.some(p => p.file === name)) name = name.replace(/\.html?$/, '') + '-2.html'; S.pages.push({ id: T.uid(), file: name, title: d.title || name, html: T.clean(d.body.innerHTML) }); canvas.innerHTML = ''; loadPage(S.pages.length - 1); T.changed(); return; }
    case 'mode': return setMode(v);
    case 'dev': device = v; return deviceWidth();
    case 'outl': outl = !outl; canvas.classList.toggle('outl', outl); return;
  }
}
app.chooseNew = async () => {
  const r = await T.modal({ title: 'Choose a site template', wide: true, body: `<div class="tpl-grid">${Object.entries(TEMPLATES).map(([k, t], i) => `<label class="tpl"><input type="radio" name="t" value="${k}" ${i ? '' : 'checked'}><span class="sw" style="--a:${PRESETS[t.theme].primary};--b:${PRESETS[t.theme].bg};--c:${PRESETS[t.theme].alt}"><i></i><i></i><i></i></span><b>${t.name}</b><small>${t.desc}</small></label>`).join('')}</div><div class="field"><label>Site name</label><input name="n" placeholder="My Site"></div>`, buttons: [{ label: 'Cancel', value: null }, { label: 'Create site', value: 1, pri: true }] });
  if (!r) return null; const t = TEMPLATES[r.t] || TEMPLATES.blank; const title = (r.n || '').trim() || 'My Site';
  const pages = t.pages(); pages.forEach(p => p.html = p.html.split('My Site').join(T.esc(title)));
  return { name: title, data: { title, theme: { ...PRESETS[t.theme] }, width: 1100, pages } };
};
app.apply = d => { S = d; S.theme = { ...PRESETS.amber, ...S.theme }; cur = Math.min(cur, S.pages.length - 1); const pos = document.activeElement === canvas || canvas.contains(document.activeElement) ? T.caret.save(canvas) : null; syncing = true; canvas.innerHTML = T.clean(pg().html); fillNav(canvas, pg().file); syncing = false; selEl = null; drawPages(); applyTheme(); props(); crumbs(); positionTool(); if (mode === 'split' || mode === 'code') { codeEl.value = pretty(pg().html); } if (mode === 'preview') preview(); if (pos) { canvas.focus(); T.caret.restore(canvas, pos); } };
app.isBusy = () => document.activeElement === codeEl || !!document.querySelector('.ws-props :focus, .ov');
T.register(app);
})();
