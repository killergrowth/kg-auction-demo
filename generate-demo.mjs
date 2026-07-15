/**
 * generate-demo.mjs — KillerGrowth BidWrangler Demo Builder
 *
 * Builds a standalone SEO auction demo for a BidWrangler prospect.
 * Pages are fully self-contained (no partial dependencies).
 *
 * Usage: node generate-demo.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── Config ────────────────────────────────────────────────────────────────
const PROSPECT = {
  name:        "Peoples Company",
  tagline:     "Land & Farm Auction Specialists",
  bwBase:      "https://peoplescompany.bidwrangler.com",
  phone:       "(515) 222-1347",
  website:     "https://www.peoplescompany.com",
  demoBase:    "https://kg-auction-demo.pages.dev",
  accentColor: "#1a5c2e",   // deep green — farm/land feel
  accentLight: "#e8f5e9",
  textDark:    "#1b2b1b",
};

const BW_FIELDS = [
  'id','name','status','starts_at','scheduled_end_time','timezone',
  'location','description','simple_description','formatted_simple_description',
  'featured_images','tag_line','items_count'
].join(',');

const DIST_DIR = path.join(__dirname, 'dist');

// ── Helpers ───────────────────────────────────────────────────────────────
function slugify(name, id) {
  const base = String(name || '')
    .toLowerCase().replace(/[^a-z0-9\s]/g,'').trim()
    .replace(/\s+/g,'-').replace(/-+/g,'-').substring(0,60).replace(/-$/,'');
  return `${base}-${id}`;
}
function esc(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function stripHtml(str) { return String(str||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim(); }
function truncate(str,len) { const t=stripHtml(str); return t.length>len?t.substring(0,len-3)+'...':t; }
function isActive(s) { return ['active','upcoming','preview','pending','scheduled'].includes((s||'').toLowerCase()); }
function statusLabel(s) {
  s=(s||'').toLowerCase();
  if(s==='active') return 'ACTIVE';
  if(['upcoming','pending','scheduled'].includes(s)) return 'UPCOMING';
  if(s==='preview') return 'PREVIEW';
  return 'PAST';
}
function formatDateTime(iso) {
  if(!iso) return '';
  try { return new Date(iso).toLocaleString('en-US',{month:'long',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/Chicago',timeZoneName:'short'}); }
  catch { return String(iso); }
}
function formatLocation(loc) {
  if(!loc) return '';
  if(typeof loc==='string') return loc;
  return [loc.city,loc.state].filter(Boolean).join(', ');
}
function bestImage(imgs,size='lg') {
  if(!imgs||!imgs.length) return '';
  const i=imgs[0]; return i[size]||i.sm||i.xs||'';
}

// ── Fetch all auctions ────────────────────────────────────────────────────
async function fetchAll() {
  const url = `${PROSPECT.bwBase}/api/feed/all?fields=${BW_FIELDS}&page=1&per_page=100&version=2`;
  const res = await fetch(url,{headers:{Accept:'application/json'}});
  if(!res.ok) throw new Error(`API ${res.status}`);
  const data = await res.json();
  const active = (data.active||{}).results||[];
  const pastData = data.past||data.complete||{};
  const past = pastData.results||[];
  const total = pastData.total||pastData.total_count||past.length;
  const all = [...active,...past];

  // paginate past
  let fetched = past.length, page = 2;
  while(fetched < total && page <= 8) {
    const r = await fetch(`${PROSPECT.bwBase}/api/feed/all?fields=${BW_FIELDS}&page=${page}&per_page=100&version=2`,{headers:{Accept:'application/json'}});
    if(!r.ok) break;
    const d = await r.json();
    const rs = ((d.past||d.complete)||{}).results||[];
    if(!rs.length) break;
    all.push(...rs); fetched+=rs.length; page++;
  }
  console.log(`  API: ${active.length} active, ${all.length-active.length} past`);
  return all;
}

// ── Shared CSS ────────────────────────────────────────────────────────────
const CSS = `
  *{box-sizing:border-box;}
  body{margin:0;font-family:'Segoe UI',system-ui,sans-serif;color:${PROSPECT.textDark};background:#f7f9f4;}

  /* Demo banner */
  .demo-banner{background:${PROSPECT.accentColor};color:#fff;text-align:center;padding:10px 20px;font-size:13px;font-weight:600;letter-spacing:.03em;}
  .demo-banner a{color:#fff;text-decoration:underline;}

  /* Nav */
  nav{background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.08);padding:0 24px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:100;}
  nav .logo{font-size:20px;font-weight:800;color:${PROSPECT.accentColor};padding:16px 0;text-decoration:none;}
  nav .logo small{font-size:11px;font-weight:400;color:#666;display:block;}
  nav .nav-links{display:flex;gap:24px;list-style:none;margin:0;padding:0;}
  nav .nav-links a{color:${PROSPECT.textDark};text-decoration:none;font-size:14px;font-weight:500;}
  nav .nav-links a:hover{color:${PROSPECT.accentColor};}
  nav .btn-nav{background:${PROSPECT.accentColor};color:#fff!important;padding:9px 20px;border-radius:6px;font-weight:700;font-size:13px;}

  /* Hero */
  .page-hero{background:linear-gradient(135deg,${PROSPECT.accentColor} 0%,#0e3d1e 100%);padding:60px 24px;text-align:center;color:#fff;}
  .page-hero h1{font-size:clamp(24px,4vw,42px);font-weight:800;margin:0 0 12px;}
  .page-hero p{font-size:16px;color:rgba(255,255,255,.85);margin:0;max-width:600px;margin:0 auto;}
  .breadcrumb{display:flex;gap:8px;align-items:center;font-size:12px;color:rgba(255,255,255,.7);margin-top:18px;justify-content:center;}
  .breadcrumb a{color:rgba(255,255,255,.7);text-decoration:none;}
  .breadcrumb .sep{color:rgba(255,255,255,.4);}
  .breadcrumb .cur{color:#fff;}

  /* Status pills */
  .pill{display:inline-block;padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;}
  .pill-active{background:#16a34a;color:#fff;}
  .pill-upcoming{background:#f59e0b;color:#1b2b1b;}
  .pill-past{background:rgba(255,255,255,.18);color:#fff;border:1px solid rgba(255,255,255,.3);}

  /* Cards */
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:24px;padding:40px 24px;max-width:1200px;margin:0 auto;}
  .card-link{display:block;text-decoration:none;color:inherit;}
  .card{background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.07);transition:box-shadow .2s,transform .2s;}
  .card-link:hover .card{box-shadow:0 8px 28px rgba(0,0,0,.13);transform:translateY(-3px);}
  .card-img{height:200px;background-size:cover;background-position:center;background-color:${PROSPECT.accentColor};position:relative;}
  .card-badge{position:absolute;top:12px;left:12px;padding:4px 11px;border-radius:16px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;}
  .card-badge.active{background:#16a34a;color:#fff;}
  .card-badge.upcoming{background:#f59e0b;color:#1b2b1b;}
  .card-badge.past{background:rgba(0,0,0,.5);color:#ddd;}
  .sold-overlay{position:absolute;inset:0;background:rgba(27,43,27,.45);display:flex;align-items:center;justify-content:center;}
  .sold-overlay span{background:#1b2b1b;color:#bbb;padding:5px 14px;border-radius:4px;font-weight:700;font-size:12px;letter-spacing:.07em;}
  .card-body{padding:18px;}
  .card-title{font-size:15px;font-weight:700;color:${PROSPECT.textDark};margin:0 0 8px;line-height:1.4;}
  .card-meta{font-size:13px;color:#6b7280;margin-bottom:4px;}
  .card-meta svg{width:14px;height:14px;vertical-align:middle;margin-right:5px;color:${PROSPECT.accentColor};}
  .card-cta{display:inline-block;margin-top:12px;font-size:13px;font-weight:700;color:${PROSPECT.accentColor};}

  /* Section headers */
  .section-head{text-align:center;padding:48px 24px 8px;}
  .section-head .eyebrow{font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:${PROSPECT.accentColor};display:block;margin-bottom:8px;}
  .section-head h2{font-size:clamp(22px,3vw,34px);font-weight:800;color:${PROSPECT.textDark};margin:0;}
  .section-head p{color:#6b7280;max-width:600px;margin:12px auto 0;font-size:15px;}
  .divider{width:48px;height:3px;background:${PROSPECT.accentColor};margin:16px auto 0;border-radius:2px;}

  /* Detail page */
  .detail-hero{background-size:cover;background-position:center;min-height:340px;position:relative;display:flex;align-items:flex-end;}
  .detail-hero::before{content:'';position:absolute;inset:0;background:linear-gradient(to bottom,rgba(27,43,27,.35),rgba(27,43,27,.8));}
  .detail-inner{position:relative;z-index:2;width:100%;padding:40px 24px 36px;}
  .detail-inner h1{color:#fff;font-size:clamp(22px,3.5vw,38px);font-weight:800;margin:0 0 8px;}
  .detail-inner p.loc{color:rgba(255,255,255,.8);margin:0;font-size:15px;}

  .sold-banner{background:${PROSPECT.textDark};border-left:4px solid ${PROSPECT.accentColor};padding:18px 24px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;}
  .sold-banner p{margin:0;color:#fff;font-weight:600;font-size:15px;}
  .sold-banner .btn-go{background:${PROSPECT.accentColor};color:#fff;padding:9px 22px;border-radius:4px;font-weight:700;font-size:13px;text-decoration:none;white-space:nowrap;}

  .detail-layout{display:grid;grid-template-columns:1fr 320px;gap:32px;max-width:1100px;margin:40px auto;padding:0 24px;}
  @media(max-width:768px){.detail-layout{grid-template-columns:1fr;} .detail-sidebar{order:-1;}}
  .detail-desc h2{color:${PROSPECT.textDark};font-size:20px;font-weight:700;margin-bottom:14px;padding-bottom:10px;border-bottom:3px solid ${PROSPECT.accentColor};display:inline-block;}
  .detail-desc p{color:#374151;line-height:1.8;margin-bottom:14px;font-size:15px;}
  .photo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin-top:28px;}
  .photo-grid img{width:100%;height:150px;object-fit:cover;border-radius:8px;}

  .sidebar-card{background:#fff;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,.09);padding:28px;position:sticky;top:90px;}
  .sidebar-card h3{color:${PROSPECT.textDark};font-size:15px;font-weight:700;margin-bottom:16px;padding-bottom:10px;border-bottom:3px solid ${PROSPECT.accentColor};}
  .meta-list{list-style:none;padding:0;margin:0;}
  .meta-list li{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid #f0f0f0;font-size:14px;color:#374151;}
  .meta-list li:last-child{border-bottom:none;}
  .meta-list .lbl{color:#9ca3af;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;display:block;margin-bottom:2px;}
  .btn-bid{display:block;background:${PROSPECT.accentColor};color:#fff!important;text-align:center;padding:14px;border-radius:6px;font-weight:700;font-size:15px;margin-top:20px;text-decoration:none;}
  .btn-bid:hover{background:#154e27;}
  .btn-all{display:block;background:transparent;color:${PROSPECT.textDark}!important;text-align:center;padding:11px;border-radius:6px;font-weight:600;font-size:13px;margin-top:10px;text-decoration:none;border:2px solid ${PROSPECT.textDark};}
  .btn-all:hover{background:#f0f4ec;}

  /* CTA */
  .cta-strip{background:${PROSPECT.textDark};padding:60px 24px;text-align:center;}
  .cta-strip h3{color:#fff;font-size:22px;font-weight:700;margin-bottom:14px;}
  .cta-strip p{color:rgba(255,255,255,.75);max-width:520px;margin:0 auto 28px;font-size:15px;}
  .btn-cta{display:inline-block;background:${PROSPECT.accentColor};color:#fff;padding:13px 30px;border-radius:6px;font-weight:700;font-size:15px;text-decoration:none;}

  /* Footer */
  footer{background:#111;color:#aaa;padding:24px;text-align:center;font-size:13px;}
  footer a{color:#ccc;text-decoration:none;}
`;

// ── Header / Footer ───────────────────────────────────────────────────────
const HEADER = () => `<!doctype html><html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🌾</text></svg>">
<style>${CSS}</style>`;

const NAV = () => `<div class="demo-banner">
  ✨ <strong>KillerGrowth Demo</strong> — This page shows what ${esc(PROSPECT.name)}'s auctions would look like with full SEO pages. Built using live BidWrangler auction data.
  &nbsp;|&nbsp; <a href="https://killergrowth.com" target="_blank">killergrowth.com</a>
</div>
<nav>
  <a href="/auctions/" class="logo">${esc(PROSPECT.name)}<small>${esc(PROSPECT.tagline)}</small></a>
  <ul class="nav-links">
    <li><a href="/auctions/">All Auctions</a></li>
    <li><a href="https://killergrowth.com" target="_blank" class="btn-nav">Get This For Your Site →</a></li>
  </ul>
</nav>`;

const FOOTER = () => `<footer>
  <p>Demo built by <a href="https://killergrowth.com" target="_blank">KillerGrowth</a> using live data from ${esc(PROSPECT.name)}'s BidWrangler account. This is a prospecting demo — not an official ${esc(PROSPECT.name)} website.</p>
</footer></body></html>`;

// ── Individual auction page ───────────────────────────────────────────────
function renderDetailPage(auction, slug) {
  const heroImg  = bestImage(auction.featured_images,'lg');
  const ogImg    = bestImage(auction.featured_images,'xl')||heroImg;
  const loc      = formatLocation(auction.location);
  const active   = isActive(auction.status);
  const sLabel   = statusLabel(auction.status);
  const startDt  = formatDateTime(auction.starts_at);
  const endDt    = formatDateTime(auction.scheduled_end_time);
  const descText = truncate(auction.simple_description||auction.description||'',160);
  const metaDesc = descText || `${auction.name} — ${loc||'Land & Farm Auction'} via ${PROSPECT.name}.`;
  const metaTitle= `${auction.name||'Auction'} | ${PROSPECT.name}`;
  const canonical= `${PROSPECT.demoBase}/auctions/${slug}/`;

  const heroStyle = heroImg ? `background-image:url('${esc(heroImg)}')` : `background:${PROSPECT.accentColor}`;

  let descHtml = '';
  if(auction.formatted_simple_description) descHtml = auction.formatted_simple_description;
  else if(auction.simple_description) descHtml = `<p>${esc(auction.simple_description)}</p>`;
  else if(auction.description) descHtml = `<p>${esc(auction.description)}</p>`;
  else descHtml = `<p>Contact ${esc(PROSPECT.name)} for more information about this auction.</p>`;

  const photos = (auction.featured_images||[]).slice(1,12).map(img=>{
    const src=img.lg||img.sm||img.xs||'';
    return src ? `<img src="${esc(src)}" alt="Auction photo" loading="lazy">` : '';
  }).filter(Boolean).join('\n');

  const schema = JSON.stringify({
    '@context':'https://schema.org','@type':'Event',
    name:auction.name||undefined, startDate:auction.starts_at||undefined, endDate:auction.scheduled_end_time||undefined,
    eventAttendanceMode:'https://schema.org/OnlineEventAttendanceMode',
    eventStatus:active?'https://schema.org/EventScheduled':'https://schema.org/EventEnded',
    location:loc?{'@type':'Place',name:loc}:undefined,
    image:ogImg?[ogImg]:undefined, description:metaDesc,
    organizer:{'@type':'Organization',name:PROSPECT.name,url:PROSPECT.website}
  },null,0);

  const soldBanner = !active ? `<div class="sold-banner">
    <p>This auction has closed. Thank you to all participants.</p>
    <a href="/auctions/" class="btn-go">View Active Auctions →</a>
  </div>` : '';

  return `${HEADER()}
<title>${esc(metaTitle)}</title>
<meta name="description" content="${esc(metaDesc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:title" content="${esc(metaTitle)}">
<meta property="og:description" content="${esc(metaDesc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(canonical)}">
${ogImg?`<meta property="og:image" content="${esc(ogImg)}">`:'' }
<meta name="robots" content="noindex, nofollow">
<script type="application/ld+json">${schema}</script>
</head><body>
${NAV()}

<section class="detail-hero" style="${heroStyle}">
  <div class="detail-inner">
    <div style="margin-bottom:10px;"><span class="pill ${active?'pill-upcoming':'pill-past'}">${sLabel}</span></div>
    <h1>${esc(auction.name||'Auction')}</h1>
    ${loc?`<p class="loc">📍 ${esc(loc)}</p>`:''}
    <div class="breadcrumb">
      <a href="/auctions/">All Auctions</a>
      <span class="sep">/</span>
      <span class="cur">${esc((auction.name||'Auction').substring(0,40))}</span>
    </div>
  </div>
</section>
${soldBanner}

<div class="detail-layout">
  <div class="detail-desc">
    <h2>About This Auction</h2>
    ${descHtml}
    ${photos?`<div class="photo-grid">${photos}</div>`:''}
  </div>
  <div class="detail-sidebar">
    <div class="sidebar-card">
      <h3>Auction Details</h3>
      <ul class="meta-list">
        ${startDt?`<li><div><span class="lbl">Starts</span>${esc(startDt)}</div></li>`:''}
        ${endDt?`<li><div><span class="lbl">Closes</span>${esc(endDt)}</div></li>`:''}
        ${loc?`<li><div><span class="lbl">Location</span>${esc(loc)}</div></li>`:''}
        <li><div><span class="lbl">Status</span>${esc(sLabel)}</div></li>
        <li><div><span class="lbl">Contact</span><a href="tel:${PROSPECT.phone.replace(/\D/g,'')}" style="color:${PROSPECT.accentColor};">${esc(PROSPECT.phone)}</a></div></li>
      </ul>
      ${active
        ? `<a href="${esc(PROSPECT.bwBase)}/ui/auctions/${auction.id}" target="_blank" rel="noopener" class="btn-bid">Register to Bid →</a>
           <a href="/auctions/" class="btn-all">← All Auctions</a>`
        : `<a href="/auctions/" class="btn-bid">View Active Auctions →</a>`
      }
    </div>
  </div>
</div>

<div class="cta-strip">
  <h3>Looking for More Auction Opportunities?</h3>
  <p>Browse all active and past auctions from ${esc(PROSPECT.name)} — land, farm, and real estate across the Midwest.</p>
  <a href="/auctions/" class="btn-cta">View All Auctions →</a>
</div>

${FOOTER()}`;
}

// ── Index page ────────────────────────────────────────────────────────────
function renderCard(auction, slug, isActive) {
  const imgUrl = bestImage(auction.featured_images,'sm');
  const loc    = formatLocation(auction.location);
  const startDt= formatDateTime(auction.starts_at);
  const sLabel = statusLabel(auction.status);
  const imgStyle = imgUrl ? `background-image:url('${esc(imgUrl)}')` : `background:${PROSPECT.accentColor}`;
  const badgeCls = isActive(auction.status) ? (auction.status==='active'?'active':'upcoming') : 'past';
  const overlay  = !isActive(auction.status) ? `<div class="sold-overlay"><span>CLOSED</span></div>` : '';

  return `<a href="/auctions/${esc(slug)}/" class="card-link">
  <div class="card">
    <div class="card-img" style="${imgStyle}">
      <span class="card-badge ${badgeCls}">${sLabel}</span>${overlay}
    </div>
    <div class="card-body">
      <p class="card-title">${esc(auction.name||'Auction')}</p>
      ${loc?`<p class="card-meta">📍 ${esc(loc)}</p>`:''}
      ${startDt?`<p class="card-meta">📅 ${esc(startDt)}</p>`:''}
      <span class="card-cta">View Details →</span>
    </div>
  </div>
</a>`;
}

function renderIndexPage(auctions, stateMap) {
  const active = auctions.filter(a=>isActive(a.status));
  const past   = auctions.filter(a=>!isActive(a.status));

  const activeGrid = active.length
    ? active.map(a=>renderCard(a,stateMap[a.id]||slugify(a.name,a.id),isActive)).join('\n')
    : `<div style="grid-column:1/-1;text-align:center;padding:40px;color:#6b7280;">No active auctions at this time. Check back soon.</div>`;

  const pastGrid = past.slice(0,48).map(a=>renderCard(a,stateMap[a.id]||slugify(a.name,a.id),isActive)).join('\n');

  const canonical = `${PROSPECT.demoBase}/auctions/`;

  return `${HEADER()}
<title>Auctions | ${esc(PROSPECT.name)}</title>
<meta name="description" content="Browse active and past land & farm auctions from ${esc(PROSPECT.name)}. Fully searchable auction listings with photos, dates, and locations.">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:title" content="Auctions | ${esc(PROSPECT.name)}">
<meta property="og:description" content="Browse active and past land & farm auctions from ${esc(PROSPECT.name)}.">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(canonical)}">
<meta name="robots" content="noindex, nofollow">
</head><body>
${NAV()}

<div class="page-hero">
  <h1>Land &amp; Farm Auctions</h1>
  <p>Active and past auction opportunities from ${esc(PROSPECT.name)} — Iowa, Wisconsin, and across the Midwest.</p>
</div>

<div class="section-head">
  <span class="eyebrow">Active &amp; Upcoming</span>
  <h2>Current Auctions</h2>
  <div class="divider"></div>
  <p>Browse live opportunities below. Click any listing for full details, property photos, and online bidding access.</p>
</div>
<div class="grid">${activeGrid}</div>

${past.length ? `<div class="section-head">
  <span class="eyebrow">Archive</span>
  <h2>Past Auctions</h2>
  <div class="divider"></div>
  <p>Sold properties and closed auctions. Great for researching what land moves in this market.</p>
</div>
<div class="grid">${pastGrid}</div>` : ''}

<div class="cta-strip">
  <h3>Ready to Bid or Sell Land?</h3>
  <p>${esc(PROSPECT.name)} specializes in land and farm auctions across the Midwest. Get in touch today.</p>
  <a href="${esc(PROSPECT.website)}" target="_blank" class="btn-cta">Visit ${esc(PROSPECT.name)} →</a>
</div>

${FOOTER()}`;
}

// ── Index redirect (root) ─────────────────────────────────────────────────
function renderRoot() {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="refresh" content="0;url=/auctions/">
<title>${esc(PROSPECT.name)} — Auction Demo</title>
<meta name="robots" content="noindex, nofollow">
</head><body>
<p>Redirecting... <a href="/auctions/">View Auctions</a></p>
</body></html>`;
}

// ── Robots + sitemap ──────────────────────────────────────────────────────
function renderRobots() {
  return `User-agent: *\nDisallow: /\n`;
}

function renderSitemap(slugs) {
  const urls = slugs.map(s=>`  <url>\n    <loc>${PROSPECT.demoBase}/auctions/${s}/</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${PROSPECT.demoBase}/auctions/</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n${urls}\n</urlset>`;
}

// ── Main ────────────────────────────────────────────────────────────────────
async function main() {
  console.log('=== KillerGrowth BidWrangler Demo Builder ===');
  console.log(`Prospect: ${PROSPECT.name}`);
  console.log(`BW API: ${PROSPECT.bwBase}\n`);

  const auctions = await fetchAll();
  if(!auctions.length) { console.error('No auctions found.'); process.exit(1); }

  const stateMap = {}; // id → slug
  const active   = auctions.filter(a=>isActive(a.status));
  const all      = auctions;

  console.log(`Building ${all.length} auction pages...`);

  // Write individual pages
  let built = 0;
  for(const auction of all) {
    const slug = slugify(auction.name, auction.id);
    stateMap[auction.id] = slug;
    const dir  = path.join(DIST_DIR,'auctions',slug);
    fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,'index.html'), renderDetailPage(auction,slug), 'utf8');
    built++;
    if(built%20===0) process.stdout.write(`  ${built}/${all.length}...\n`);
  }

  // Write index
  const indexDir = path.join(DIST_DIR,'auctions');
  fs.mkdirSync(indexDir,{recursive:true});
  fs.writeFileSync(path.join(indexDir,'index.html'), renderIndexPage(all,stateMap), 'utf8');
  console.log('  Wrote: dist/auctions/index.html');

  // Write root redirect
  fs.writeFileSync(path.join(DIST_DIR,'index.html'), renderRoot(), 'utf8');

  // Write robots.txt
  fs.writeFileSync(path.join(DIST_DIR,'robots.txt'), renderRobots(), 'utf8');

  // Write sitemap
  const slugs = Object.values(stateMap);
  fs.writeFileSync(path.join(DIST_DIR,'sitemap.xml'), renderSitemap(slugs), 'utf8');

  console.log(`\nDone. ${built} auction pages built.`);
  console.log(`Active: ${active.length} | Past: ${all.length - active.length}`);
  console.log(`Output: ${DIST_DIR}`);
}

main().catch(e=>{console.error(e);process.exit(1);});