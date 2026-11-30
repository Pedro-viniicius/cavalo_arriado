#!/usr/bin/env node
/* Build sem dependências: node build.js
   Lê content.json + src/template.html e gera dist/<slug>.html para cada página.
   Página com "layout": "hero" usa src/template-hero.html, com o src/hero.css embutido. */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const SRC = path.join(ROOT, "src");
const DIST = path.join(ROOT, "dist");
const content = JSON.parse(fs.readFileSync(path.join(ROOT, "content.json"), "utf8"));
const template = fs.readFileSync(path.join(SRC, "template.html"), "utf8");
const templateHero = fs.readFileSync(path.join(SRC, "template-hero.html"), "utf8");
// CSS da página só hero, embutido no HTML (sem requisição extra): o styles.css da página longa
// (mesma identidade, uma fonte só), sem os @font-face dele, mais o hero.css com as fontes e o que
// muda na página de um botão só. Tira comentários e espaços que não fazem falta.
const minCss = (css) => css
  .replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ")
  .replace(/ ?([{};,>]) ?/g, "$1").replace(/: /g, ":").replace(/;}/g, "}").trim();
const heroCss = minCss(
  fs.readFileSync(path.join(SRC, "styles.css"), "utf8").replace(/@font-face\s*\{[^}]*\}/g, "") +
  fs.readFileSync(path.join(SRC, "hero.css"), "utf8"));
const version = Date.now().toString(36);

const esc = (s) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const isPlaceholder = (s) => /^\s*\[.*\]\s*$/.test(String(s || ""));

/* ---------- Ícones SVG inline (decorativos) ---------- */
const svg = (inner, vb = "0 0 24 24") =>
  `<svg viewBox="${vb}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ICONS = {
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  circleCheck: svg('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  bell: svg('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
  shield: svg('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/><path d="M8 11l2 2 4-4"/>'),
  chat: svg('<path d="M4 5h16v11H9l-5 4z"/><path d="M9 10.5h6"/>'),
  exit: svg('<path d="M10 4H5v16h5"/><path d="M14 8l4 4-4 4"/><path d="M18 12H9"/>'),
  users: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.3c2.1.7 3.5 2.8 3.5 5.7"/>'),
  arrow: svg('<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>'),
  checkBold: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5.3-.5c.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9a9.7 9.7 0 0 1 2.9 6.9c0 5.4-4.4 9.8-9.8 9.8zm8.4-18.2A11.8 11.8 0 0 0 12 .2C5.5.2.2 5.5.2 12c0 2.1.5 4.1 1.6 5.9L.1 24l6.3-1.7a11.8 11.8 0 0 0 5.6 1.4c6.5 0 11.8-5.3 11.8-11.8 0-3.1-1.2-6.1-3.4-8.3z"/></svg>',
};

/* Ícones dos produtos mais vendidos da Black (traço, na grade de 24) */
const PRODUCTS = {
  airfryer: svg('<path d="M6 9a6 5 0 0 1 12 0v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M6 12.5h12"/><path d="M10 16.5h4"/><circle cx="12" cy="7.5" r="1.3"/>'),
  phone: svg('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
  tv: svg('<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'),
  headphones: svg('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="6.5" rx="1.5"/><rect x="16.5" y="14" width="4.5" height="6.5" rx="1.5"/>'),
  notebook: svg('<rect x="4.5" y="5" width="15" height="10" rx="1.5"/><path d="M2.5 19h19l-1.5-4H4z"/>'),
  watch: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="3"/><path d="M9 6.5 9.5 3h5l.5 3.5M9 17.5l.5 3.5h5l.5-3.5"/><path d="M12 10v2.2l1.4 1"/>'),
  gamepad: svg('<path d="M7 8h10a4.5 4.5 0 0 1 4.3 5.8l-1 3.4a2.2 2.2 0 0 1-3.8.8L14.4 16H9.6l-2.1 2a2.2 2.2 0 0 1-3.8-.8l-1-3.4A4.5 4.5 0 0 1 7 8z"/><path d="M8 11v3M6.5 12.5h3"/><path d="M15.5 11.5h.01M17.5 13.5h.01"/>'),
  perfume: svg('<rect x="5.5" y="9" width="13" height="12" rx="3"/><path d="M9.5 9V6h5v3"/><path d="M10.5 6V3.5h3V6"/><path d="M9 14.5h6"/>'),
};

/* Símbolo da marca: etiqueta inclinada com % */
const TAG = (cls = "logo__mark") =>
  `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><g transform="rotate(-14 32 32)"><path fill="#FFC21A" d="M14 14h36a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H14L4 32z"/><circle cx="13" cy="32" r="3.2" fill="#0E0E10"/><circle cx="27" cy="23.5" r="4.6" fill="none" stroke="#0E0E10" stroke-width="3.4"/><circle cx="43" cy="40.5" r="4.6" fill="none" stroke="#0E0E10" stroke-width="3.4"/><path d="M42 20 28 44" stroke="#0E0E10" stroke-width="3.6" stroke-linecap="round"/></g></svg>`;
const logo = (brand) => {
  const [a, ...b] = brand.split(" ");
  return `<a class="logo" href="#conteudo" aria-label="${esc(brand)}">${TAG()}<span class="logo__word" aria-hidden="true"><span class="logo__a">${esc(a.toUpperCase())}</span><span class="logo__b">${esc(b.join(" ").toUpperCase())}</span></span></a>`;
};
const logoStatic = (brand) => logo(brand).replace(/^<a class="logo" href="#conteudo" aria-label="([^"]*)">/, '<p class="logo"><span class="visually-hidden">$1</span>').replace(/<\/a>$/, "</p>");

const showcaseArt = `<svg class="showcase__art" viewBox="0 0 120 120" aria-hidden="true" focusable="false"><g transform="rotate(-14 60 60)"><path d="M40 22H96Q104 22 104 30V90Q104 98 96 98H40L14 60Z" fill="#F0AE00" stroke="#F0AE00" stroke-width="6" stroke-linejoin="round"/><circle cx="32" cy="60" r="6" fill="#FFC21A"/><circle cx="60" cy="46" r="7.5" fill="none" stroke="#FFC21A" stroke-width="6"/><circle cx="84" cy="74" r="7.5" fill="none" stroke="#FFC21A" stroke-width="6"/><path d="M88 38 56 82" stroke="#FFC21A" stroke-width="7" stroke-linecap="round"/></g></svg>`;

function highlight(text, word) {
  const t = esc(text);
  if (!word) return t;
  const w = esc(word);
  const i = t.indexOf(w);
  return i < 0 ? t : t.slice(0, i) + `<span class="hl">${w}</span>` + t.slice(i + w.length);
}

// Título da página longa: destaque em selo amarelo (hl) e, se houver, uma palavra em verde (accent).
function headline(text, hl, accent) {
  let t = highlight(text, hl);
  if (!accent) return t;
  const w = esc(accent), i = t.lastIndexOf(w);
  return i < 0 ? t : t.slice(0, i) + `<span class="accent">${w}</span>` + t.slice(i + w.length);
}

/* ---------- Partes do hero que as duas páginas usam ---------- */
const marqueeOf = (items) => `<span class="marquee__set">${items.map((t) => `<span>${esc(t)}</span><span>✦</span>`).join("")}</span>`;

const prodImg = (it, cls, size) => it.image
  ? `<img class="${cls}" src="${esc(it.image)}" alt="${esc(it.alt || it.name)}" width="${size}" height="${size}" loading="${cls === "pcard__img" ? "eager" : "lazy"}" decoding="async">`
  : `<span class="${cls}">${PRODUCTS[it.icon] || ICONS.check}</span>`;

// Os dois cartões da vitrine amarela (heroPicks): o escuro flutua, o claro fica inclinado.
const heroCardsOf = (best) => best.heroPicks.map((n, i) => {
  const it = best.items[n];
  const flag = i === 0
    ? `<span class="badge badge--accent">${esc(it.off)}</span><span class="pcard__ok">✓ ${esc(it.badge)}</span>`
    : `<span class="badge badge--urgent">${esc(it.badge)}</span><span class="badge badge--dark">${esc(it.off)}</span>`;
  return `        <div class="pcard pcard--${i === 0 ? "dark" : "light"}">${prodImg(it, "pcard__img", 92)}<div class="pcard__body"><p class="pcard__flags">${flag}</p><p class="pcard__name">${esc(it.short)}</p><p class="pcard__old"><s>${esc(it.oldPrice)}</s></p><p class="pcard__price">${esc(it.price)}</p></div></div>`;
}).join("\n");
const stickerOf = (best) => best.heroSticker.map((t) => `<span>${esc(t)}</span>`).join("");

// Contagem regressiva até a data real do evento: preenchida já na leitura do HTML (sem salto) e a
// cada segundo. Sem JS, fica o rótulo e os "--".
const countdownScript = `<script>(function(){var r=document.querySelector("[data-countdown]");if(!r)return;var t=Date.parse(r.getAttribute("data-countdown")+"T00:00:00-03:00"),q=function(k){return r.querySelector('[data-cd="'+k+'"]')},p=function(n){return String(n).padStart(2,"0")},id;
function f(){var s=Math.max(0,Math.floor((t-Date.now())/1e3));if(!s){r.querySelector("[data-cd-label]").textContent=r.getAttribute("data-live-label");r.querySelector("[data-cd-boxes]").hidden=true;clearInterval(id);return}
q("d").textContent=p(Math.floor(s/86400));q("h").textContent=p(Math.floor(s%86400/3600));q("m").textContent=p(Math.floor(s%3600/60));q("s").textContent=p(s%60)}f();id=setInterval(f,1e3)})();</script>`;

function renderPage(site, p) {
  const fill = (s) => String(s).replace(/\{\{(\w+)\}\}/g, (_, k) => p[k] ?? "");
  const benefits = p.benefits.slice(0, 4).map((b) =>
    `      <li class="benefit"><span class="benefit__icon">${ICONS[b.icon] || ICONS.check}</span><h3>${esc(b.title)}</h3><p>${esc(b.text)}</p></li>`).join("\n");
  const steps = p.steps.slice(0, 3).map((s, i) =>
    `      <li class="step"><span class="step__n" aria-hidden="true">${i + 1}</span><h3><span class="visually-hidden">Passo ${i + 1}: </span>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join("\n");

  // Os mais vendidos da Black: grade da seção e os dois cartões da vitrine do hero.
  const best = p.bestsellers;
  const bestsellers = best.items.map((it, i) =>
    `      <li class="top-item"><span class="top-item__rank" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>${prodImg(it, "top-item__img", 160)}<p class="top-item__flags"><span class="badge badge--urgent">${esc(it.badge)}</span><span class="top-item__sold">${esc(it.sold)}</span></p><h3>${esc(it.name)}</h3><p class="top-item__old"><s>${esc(it.oldPrice)}</s> <span class="badge badge--accent">${esc(it.off)}</span></p><p class="top-item__price">${esc(it.price)} <small>no Pix</small></p></li>`).join("\n");
  const heroCards = heroCardsOf(best);
  const heroBadges = p.hero.badges.slice(0, 3).map((t) =>
    `          <li>${ICONS.checkBold}${esc(t)}</li>`).join("\n");
  const categories = (p.categories || []).map((t) => `      <li>${esc(t)}</li>`).join("\n");
  const marquee = marqueeOf(p.marquee);


  let preview = "";
  if (p.preview && p.preview.items?.length) {
    const items = p.preview.items.map((it) => {
      const img = isPlaceholder(it.image)
        ? `<!-- ${esc(it.image)} --><span class="offer__img offer__ph" aria-hidden="true">[FOTO]</span>`
        : `<img class="offer__img" src="${esc(it.image)}" alt="${esc(it.alt || it.name)}" width="64" height="64" loading="lazy" decoding="async">`;
      return `          <li class="offer">${img}<div><span class="badge badge--${esc(it.badgeType || "accent")}">${esc(it.badge)}</span><p class="offer__name">${esc(it.name)}</p><p class="offer__old"><s>${esc(it.oldPrice)}</s></p><p class="offer__price">${esc(it.price)}</p></div></li>`;
    }).join("\n");
    preview = `    <figure class="preview">
      <h3 class="preview__title">${esc(p.preview.title || "Exemplo real do grupo")}</h3>
      <div class="preview__head">${TAG()}<div><p class="preview__name">${esc(p.preview.senderName)}</p><p class="preview__label">Prévia de como as ofertas chegam</p></div></div>
      <ul class="offers" role="list">
${items}
      </ul>
      <figcaption class="preview__label preview__cap">${esc(p.preview.label)}</figcaption>
    </figure>`;
  }

  const trustPoints = p.trust.points.map((t) =>
    `      <li>${ICONS.circleCheck}<span>${esc(t)}</span></li>`).join("\n");
  const faq = p.trust.faq.map((f) =>
    `      <details><summary>${esc(f.q)}</summary><p>${esc(fill(f.a))}</p></details>`).join("\n");

  const a = site.analytics || {};
  const hasAnalytics = !!(a.ga4Id || a.clarityId || a.metaPixelId);
  const consent = hasAnalytics ? `<div class="consent" id="consent" role="region" aria-label="Cookies" hidden>
  <p>Usamos cookies de medição para melhorar esta página. <a href="${esc(site.privacyUrl)}">Saiba mais</a>.</p>
  <div class="consent__actions"><button type="button" data-consent="denied">Recusar</button><button type="button" data-consent="granted">Aceitar</button></div>
</div>` : "";

  // A/B: índice via ?h= e ?c=, aplicado antes da pintura (script síncrono logo após o hero).
  const ab = p.ab || {};
  const abScript = (ab.headlines?.length > 1 || ab.ctas?.length > 1)
    ? `<script>(function(){var q=new URLSearchParams(location.search),H=${JSON.stringify(ab.headlines || [])},C=${JSON.stringify(ab.ctas || [])},hl=${JSON.stringify(p.hero.headlineHighlight || "")},ac=${JSON.stringify(p.hero.headlineAccent || "")};
var h=+q.get("h")||0,c=+q.get("cta")||0;if(!H[h])h=0;if(!C[c])c=0;document.documentElement.setAttribute("data-variant","h"+h+"c"+c);
if(h){var el=document.getElementById("titulo"),t=H[h],parts=[[hl,"hl"],[ac,"accent"]].filter(function(x){return x[0]&&t.indexOf(x[0])>=0}).sort(function(a,b){return t.indexOf(a[0])-t.indexOf(b[0])}),pos=0;el.textContent="";
parts.forEach(function(x){var i=t.indexOf(x[0],pos);if(i<0)return;el.appendChild(document.createTextNode(t.slice(pos,i)));var s=document.createElement("span");s.className=x[1];s.textContent=x[0];el.appendChild(s);pos=i+x[0].length});el.appendChild(document.createTextNode(t.slice(pos)))}
if(c){document.querySelectorAll('[data-ab="cta"]').forEach(function(n){n.textContent=C[c]})}})();</script>`
    : "";

  const base = String(site.baseUrl).replace(/\/$/, "");
  const file = p.slug === "index" ? "" : `${p.slug}.html`;
  const config = { niche: p.niche, slug: p.slug, analytics: a };

  const vars = {
    niche: esc(p.niche), version,
    seoTitle: esc(p.seo.title), seoDescription: esc(p.seo.description),
    canonical: esc(`${base}/${file}`), ogImage: esc(`${base}/${p.seo.ogImage}`),
    brand: esc(site.brand), eventLabel: esc(site.eventLabel),
    configJson: JSON.stringify(config).replace(/</g, "\\u003c"),
    logo: logo(site.brand), logoSmall: logoStatic(site.brand),
    iconCheck: ICONS.checkBold, iconWhatsapp: ICONS.whatsapp, iconArrow: ICONS.arrow, iconUsers: ICONS.users,
    marquee, marqueeLabel: esc(p.marquee.join(" · ")), topCta: esc(p.hero.topCta || p.hero.cta),
    heroEyebrow: esc(p.hero.eyebrow),
    heroHeadline: headline(p.hero.headline, p.hero.headlineHighlight, p.hero.headlineAccent),
    heroSub: esc(p.hero.subheadline), heroSubStrong: esc(p.hero.subheadlineStrong || ""),
    heroCta: esc(p.hero.cta), heroMicro: esc(p.hero.microcopy),
    heroBadges, heroProof: esc(p.hero.proof), heroProofText: esc(p.hero.proofText),
    eventIso: esc(site.eventDateIso), countdownLabel: esc(p.countdown.label), countdownLive: esc(p.countdown.labelLive), countdownScript,
    showcaseArt, showcaseLabel: esc(best.heroLabel), heroCards,
    showcaseSticker: stickerOf(best),
    bestEyebrow: esc(best.eyebrow), bestTitle: esc(best.title), bestIntro: esc(best.intro), bestLabel: esc(best.label || ""), bestsellers, categories,
    inviteUrl: esc(p.inviteUrl), abScript,
    benefits, steps, preview, trustTitle: esc(p.trust.title), trustPoints, faq,
    finalHeadline: esc(p.final.headline), finalText: esc(p.final.text), finalCta: esc(p.final.cta || p.hero.cta),
    affiliateNotice: esc(site.legal.affiliateNotice), priceNotice: esc(site.legal.priceNotice),
    owner: esc(site.legal.owner), privacyUrl: esc(site.privacyUrl), consent,
  };
  return fillTemplate(template, vars);
}

function fillTemplate(tpl, vars) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => {
    if (!(k in vars)) throw new Error(`Variável sem valor no template: ${k}`);
    return vars[k];
  });
}

/* ---------- Página só hero (layout "hero"): um hero e um único botão ----------
   Mesmo visual do hero da página longa (identidade v2 de 13/11/2026), sem nada que concorra com o
   botão: sem o botão do topo, sem barra fixa, logo sem link. A faixa corrida, a contagem e a vitrine
   vêm da página de "inviteFrom" (index), para os dados ficarem num lugar só. */

// O convite e as partes compartilhadas vêm de outra página (inviteFrom), para o grupo ter um endereço só.
function sourceOf(p) {
  const from = content.pages.find((x) => x.slug === (p.inviteFrom || "index"));
  if (!from) throw new Error(`${p.slug}: página "${p.inviteFrom || "index"}" não existe`);
  return from;
}
function inviteOf(p) {
  if (p.inviteUrl) return p.inviteUrl;
  const from = sourceOf(p);
  if (!from.inviteUrl) throw new Error(`${p.slug}: sem inviteUrl (nem em "${from.slug}")`);
  return from.inviteUrl;
}

// Título em linhas fixas (cada uma é um bloco que não quebra): a troca da fonte de título muda a
// largura, nunca a altura, e nada abaixo se mexe. Destaque em faixa amarela (hl) e acento verde.
function headlineLines(lines, hl, accent) {
  return lines.map((l) => {
    let t = highlight(l, hl);
    if (accent && !(hl && l.includes(hl))) {
      const w = esc(accent), i = t.lastIndexOf(w);
      if (i >= 0) t = t.slice(0, i) + `<span class="accent">${w}</span>` + t.slice(i + w.length);
    }
    return `<span class="l">${t}</span>`;
  }).join(" ");
}

function renderHero(site, p) {
  const base = String(site.baseUrl).replace(/\/$/, "");
  const src = sourceOf(p);
  const best = src.bestsellers;
  const marqueeItems = p.marquee || src.marquee;
  const countdown = p.countdown || src.countdown;
  const badges = p.hero.badges.slice(0, 3).map((t) => `          <li>${ICONS.checkBold}${esc(t)}</li>`).join("\n");
  const config = { niche: p.niche, slug: p.slug, analytics: site.analytics || {} };
  return fillTemplate(templateHero, {
    niche: esc(p.niche), version,
    seoTitle: esc(p.seo.title), seoDescription: esc(p.seo.description), robots: esc(p.seo.robots || "index,follow"),
    // O .htaccess serve /slug a partir de slug.html e redireciona o .html para o endereço limpo.
    canonical: esc(`${base}/${p.slug === "index" ? "" : p.slug}`), ogImage: esc(`${base}/${p.seo.ogImage}`),
    brand: esc(site.brand), eventLabel: esc(site.eventLabel),
    css: heroCss, configJson: JSON.stringify(config).replace(/</g, "\\u003c"),
    marquee: marqueeOf(marqueeItems), marqueeLabel: esc(marqueeItems.join(" · ")),
    logo: logoStatic(site.brand),
    heroEyebrow: esc(p.hero.eyebrow || site.eventLabel),
    heroHeadline: headlineLines(p.hero.headlineLines, p.hero.headlineHighlight, p.hero.headlineAccent),
    heroSub: esc(p.hero.subheadline),
    eventIso: esc(site.eventDateIso), countdownLabel: esc(countdown.label), countdownLive: esc(countdown.labelLive), countdownScript,
    iconWhatsapp: ICONS.whatsapp, iconArrow: ICONS.arrow, iconCheck: ICONS.checkBold,
    heroCta: esc(p.hero.cta), heroCtaOpening: esc(p.hero.ctaOpening),
    inviteUrl: esc(inviteOf(p)), badges,
    showcaseArt, showcaseLabel: esc(best.heroLabel), showcaseSticker: stickerOf(best), heroCards: heroCardsOf(best),
    showcaseSeal: esc(best.heroSeal || "Preços do Mercado Livre em 13/11"),
    storesNotice: esc(p.legal.storesNotice), affiliateNotice: esc(site.legal.affiliateNotice),
    privacyUrl: esc(site.privacyUrl),
  });
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, e.name), t = path.join(to, e.name);
    e.isDirectory() ? copyDir(s, t) : fs.copyFileSync(s, t);
  }
}

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
copyDir(path.join(SRC, "assets"), path.join(DIST, "assets"));
fs.copyFileSync(path.join(SRC, "styles.css"), path.join(DIST, "styles.css"));
fs.copyFileSync(path.join(SRC, "main.js"), path.join(DIST, "main.js"));
fs.copyFileSync(path.join(SRC, ".htaccess"), path.join(DIST, ".htaccess"));
// Contador anônimo de toques e link direto para o grupo (idênticos aos da Desejo de Menina e da
// Decisões que Dão Lucro) e a política de privacidade.
for (const f of ["contar.php", "entrar.php"]) fs.copyFileSync(path.join(SRC, f), path.join(DIST, f));
fs.writeFileSync(path.join(DIST, "privacidade.html"),
  fs.readFileSync(path.join(SRC, "privacidade.html"), "utf8").replace('href="styles.css"', `href="styles.css?v=${version}"`));

const warnings = [];
for (const p of content.pages) {
  const html = p.layout === "hero" ? renderHero(content.site, p) : renderPage(content.site, p);
  fs.writeFileSync(path.join(DIST, `${p.slug}.html`), html);
  const ph = [...new Set((html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").match(/\[(?!data-)[^\]<"]{1,200}\]/g) || []))];
  if (ph.length) warnings.push(`${p.slug}.html: ${ph.length} placeholders → ${ph.join(" | ")}`);
  if (/\[CODIGO\]/.test(p.layout === "hero" ? inviteOf(p) : p.inviteUrl)) warnings.push(`${p.slug}: inviteUrl ainda é placeholder`);
  console.log(`✓ dist/${p.slug}.html (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
}
warnings.forEach((w) => console.warn("⚠ " + w));
