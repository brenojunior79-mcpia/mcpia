// Visual "Pagina PRO" (estrutura v1 da skill pagina-pro, pedido do Breno em 05/12/2026).
// Ordem dos blocos: barra de urgencia > heroi (selo, headline, mockup, subtitulo, botao) > faixa de destaques >
// problema > mecanismo > o que voce recebe > para quem e > bonus > depoimentos > oferta empilhada > garantia >
// perguntas > fecho emocional > rodape.
// Regras da v1: preco so na oferta (sem caixa), 1 acao por pagina, sem barra fixa, botao em 1a pessoa.
import { Section, RenderOptions, esc, rich, safeUrl, safeImg, safeAccent, safePixel, hexToRgb, darken, priceNumber, formatPrice, videoEmbed } from './sales-page'

function btn(label: string, url: string, extra?: string): string {
  return '<a href="' + esc(safeUrl(url)) + '" class="btn" data-cta' + (extra || '') + '><span>' + esc(label || 'Quero o meu agora') + '</span></a>'
}

function olho(t: string): string { return t ? '<div class="olho">' + esc(t) + '</div>' : '' }

function valorNum(v: any): number { return priceNumber(v) || 0 }

function moeda(n: number): string {
  return 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: n % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })
}

function midiaHeroi(m: Section | undefined): string {
  if (!m) return ''
  const d = m.data || {}
  if (d.mode === 'video') {
    const v = videoEmbed(d.videoUrl)
    if (!v) return ''
    if (v.kind === 'link') {
      return '<div class="h-video' + (v.vertical ? ' vvert' : '') + '"><a class="vlink" href="' + esc(v.src) + '" target="_blank" rel="noopener">' +
        (v.thumb ? '<img src="' + esc(v.thumb) + '" alt="Assistir ao vídeo"/>' : '') +
        '<span class="vplay" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34"><path d="M8 5v14l11-7z" fill="#fff"/></svg></span></a></div>'
    }
    return '<div class="h-video"><video src="' + esc(v.src) + '" controls playsinline preload="metadata"></video></div>'
  }
  const img = safeImg(d.image)
  if (d.mode === 'none' || !img) return ''
  return '<div class="h-mock"><img src="' + esc(img) + '" alt="' + esc(d.caption || 'Imagem do produto') + '" fetchpriority="high"/></div>'
}

function bloco(s: Section, ctx: { url: string; label: string; heroMedia?: Section }): string {
  const d = s.data || {}
  switch (s.type) {
    case 'headline':
      return '<section class="sec heroi" id="topo"><div class="w880 centro">' +
        (d.tag ? '<div class="selo">' + esc(d.tag) + '</div>' : '') +
        '<h1 class="h1">' + rich(d.title) + '</h1>' +
        midiaHeroi(ctx.heroMedia) +
        (d.subtitle ? '<p class="lead w680">' + rich(d.subtitle) + '</p>' : '') +
        '<div class="h-cta">' + btn(d.btnText || ctx.label, '#recebe') + '</div>' +
        (d.note ? '<div class="micro">' + esc(d.note) + '</div>' : '') +
        '</div></section>'

    case 'media':
      return '' // no PRO a imagem/video aparece dentro do heroi

    case 'valueStrip': {
      const its = (d.items || []).filter(function(x: any) { return String(x || '').trim() }).slice(0, 4)
      if (!its.length) return ''
      return '<section class="faixa"><div class="w1020 faixa-in">' + its.map(function(x: string) {
        return '<div class="fx"><span class="fx-i">✓</span><span>' + esc(x) + '</span></div>'
      }).join('') + '</div></section>'
    }

    case 'problem': {
      const its = (d.items || []).filter(function(x: any) { return String(x || '').trim() }).slice(0, 6)
      if (!its.length && !String(d.title || '').trim()) return ''
      return '<section class="sec sec--s2"><div class="w960 centro">' +
        (d.title ? '<h2 class="h2">' + rich(d.title) + '</h2>' : '') +
        (its.length ? '<div class="chips">' + its.map(function(x: string) { return '<div class="chip"><span class="chip-x">✕</span>' + esc(x) + '</div>' }).join('') + '</div>' : '') +
        (d.closing ? '<p class="lead w680 fecho-p">' + rich(d.closing) + '</p>' : '') +
        '</div></section>'
    }

    case 'mechanism': {
      const st = (d.steps || []).filter(function(x: any) { return x && String(x.title || '').trim() }).slice(0, 4)
      return '<section class="sec"><div class="w1020 centro">' + olho(d.eyebrow) +
        (d.title ? '<h2 class="h2">' + rich(d.title) + '</h2>' : '') +
        (d.text ? '<p class="lead w680" style="margin-top:14px">' + rich(d.text) + '</p>' : '') +
        (st.length ? '<div class="passos">' + st.map(function(p: any, i: number) {
          return '<div class="card passo"><div class="num">' + (i + 1) + '</div><b>' + rich(p.title) + '</b>' + (p.text ? '<p>' + rich(p.text) + '</p>' : '') + '</div>'
        }).join('') + '</div>' : '') +
        '</div></section>'
    }

    case 'contents': {
      const its = (d.items || []).filter(function(x: any) { return x && String(x.title || '').trim() })
      if (!its.length) return ''
      return '<section class="sec sec--s2" id="recebe"><div class="w880">' +
        '<div class="centro">' + olho(d.eyebrow || 'O QUE VOCÊ RECEBE') + '<h2 class="h2">' + rich(d.title || 'Tudo o que você recebe') + '</h2></div>' +
        '<ul class="lista">' + its.map(function(it: any) {
          return '<li><span class="ok">✓</span><div><b>' + rich(it.title) + '</b>' + (it.text ? '<p>' + rich(it.text) + '</p>' : '') + '</div></li>'
        }).join('') + '</ul></div></section>'
    }

    case 'forWho': {
      const its = (d.items || []).filter(function(x: any) { return x && String(x.title || '').trim() })
      if (!its.length) return ''
      return '<section class="sec"><div class="w880"><div class="centro"><h2 class="h2">' + rich(d.title || 'Este material é para você que…') + '</h2></div>' +
        '<div class="quem">' + its.map(function(it: any) {
          return '<div class="card quem-i"><span class="ok">✓</span><div><b>' + rich(it.title) + '</b>' + (it.text ? '<p>' + rich(it.text) + '</p>' : '') + '</div></div>'
        }).join('') + '</div></div></section>'
    }

    case 'painText': {
      const paras = String(d.text || '').split(/\n{2,}|\n/).filter(function(p) { return p.trim() })
      if (!paras.length && !String(d.title || '').trim()) return ''
      return '<section class="sec"><div class="w680">' + '<div class="centro">' + olho(d.eyebrow) + (d.title ? '<h2 class="h2">' + rich(d.title) + '</h2>' : '') + '</div>' +
        paras.map(function(p) { return '<p class="corpo" style="margin-top:18px">' + rich(p) + '</p>' }).join('') + '</div></section>'
    }

    case 'howto': {
      const st = (d.steps || []).filter(function(x: any) { return x && String(x.title || '').trim() })
      if (!st.length) return ''
      return '<section class="sec"><div class="w880 centro"><h2 class="h2">' + rich(d.title || 'Como usar') + '</h2>' +
        '<div class="passos">' + st.map(function(p: any, i: number) {
          return '<div class="card passo"><div class="num">' + (i + 1) + '</div><b>' + rich(p.title) + '</b>' + (p.text ? '<p>' + rich(p.text) + '</p>' : '') + '</div>'
        }).join('') + '</div></div></section>'
    }

    case 'bonus': {
      const its = (d.items || []).filter(function(x: any) { return x && (String(x.title || '').trim() || String(x.text || '').trim()) })
      if (!its.length) return ''
      return '<section class="sec sec--s2"><div class="w1020 centro">' +
        '<div class="badge">🎁 ' + its.length + (its.length > 1 ? ' BÔNUS EXCLUSIVOS' : ' BÔNUS EXCLUSIVO') + '</div>' +
        '<h2 class="h2" style="margin-top:16px">' + rich(d.title || 'E você ainda leva estes bônus') + '</h2>' +
        '<div class="bonus">' + its.map(function(b: any, i: number) {
          const img = safeImg(b.image)
          const v = valorNum(b.value)
          return '<div class="card bn">' + (img ? '<div class="bn-capa"><img src="' + esc(img) + '" alt="" loading="lazy"/></div>' : '<div class="bn-capa bn-vazia">🎁</div>') +
            '<div class="bn-tx"><div class="bn-num">BÔNUS ' + String(i + 1).padStart(2, '0') + '</div>' +
            (b.title ? '<b>' + rich(b.title) + '</b>' : '') + (b.text ? '<p>' + rich(b.text) + '</p>' : '') +
            (v ? '<div class="bn-val">Valor: <s>' + moeda(v) + '</s> <span>grátis hoje</span></div>' : '') + '</div></div>'
        }).join('') + '</div></div></section>'
    }

    case 'testimonials': {
      const its = (d.items || []).filter(function(x: any) { return x && String(x.text || '').trim() })
      if (!its.length) return ''
      return '<section class="sec"><div class="w1020 centro">' + olho('E FUNCIONA MESMO?') + '<h2 class="h2">' + rich(d.title || 'Quem já está usando conta.') + '</h2>' +
        '<div class="depo">' + its.map(function(t: any) {
          return '<div class="card dp"><p>“' + rich(t.text) + '”</p><div class="who"><div class="av">' + esc(String(t.name || 'A').trim().charAt(0).toUpperCase()) + '</div><div><b>' + esc(t.name) + '</b><span>' + esc(t.role) + '</span></div></div></div>'
        }).join('') + '</div></div></section>'
    }

    case 'offer': {
      const stack = (d.stack || []).filter(function(x: any) { return x && String(x.name || '').trim() })
      const its = (d.items || []).filter(function(x: any) { return String(x || '').trim() })
      const total = stack.reduce(function(a: number, x: any) { return a + valorNum(x.value) }, 0)
      const old = valorNum(d.oldPrice)
      const ancora = total || old
      const preco = priceNumber(d.price)
      return '<section class="sec oferta" id="oferta"><div class="w680 centro">' +
        '<h2 class="h2">' + rich(d.title || 'Tudo o que será liberado para você hoje') + '</h2>' +
        (d.period ? '<p class="lead" style="margin-top:10px">' + esc(d.period) + '</p>' : '') +
        '<div class="card plano">' +
        (stack.length ? '<div class="pilha"><div class="pilha-t">Tudo o que você recebe hoje</div>' + stack.map(function(x: any) {
          const v = valorNum(x.value)
          return '<div class="pl"><span>✓ ' + esc(x.name) + '</span>' + (v ? '<s>' + moeda(v) + '</s>' : '') + '</div>'
        }).join('') + '</div>' : (its.length ? '<ul class="inc">' + its.map(function(x: string) { return '<li><span class="ok">✓</span>' + rich(x) + '</li>' }).join('') + '</ul>' : '')) +
        (ancora ? '<div class="ancora">' + (total ? 'Valor total: ' : 'De ') + '<s>' + moeda(ancora) + '</s></div><div class="por">por apenas</div>' : '') +
        '<div class="preco"><span class="cifrao">R$</span>' + formatPrice(d.price) + '</div>' +
        btn(d.btnText || ctx.label, d.btnUrl || ctx.url, ' data-price="' + esc(preco || '') + '"') +
        '<div class="selos"><span>🔒 Pagamento seguro</span><span>⚡ Acesso imediato</span><span>💳 Pix ou cartão</span></div>' +
        (d.note ? '<div class="micro">' + esc(d.note) + '</div>' : '') +
        '</div>' +
        '<div class="pos"><div class="pos-i"><b>1</b><span>Garanta seu acesso</span></div><div class="pos-i"><b>2</b><span>Receba no e-mail</span></div><div class="pos-i"><b>3</b><span>Comece a usar hoje</span></div></div>' +
        '</div></section>'
    }

    case 'guarantee': {
      if (!String(d.text || '').trim() && !String(d.days || '').trim()) return ''
      return '<section class="sec sec--s2"><div class="w680 centro"><div class="card garantia">' +
        '<div class="g-selo"><b>' + esc(d.days || '7') + '</b><span>DIAS</span></div>' +
        '<h2 class="h2 h2--peq">' + rich(d.title || ('Garantia incondicional de ' + (d.days || '7') + ' dias')) + '</h2>' +
        (d.text ? '<p class="corpo" style="margin-top:12px">' + rich(d.text) + '</p>' : '') + '</div></div></section>'
    }

    case 'faq': {
      const its = (d.items || []).filter(function(x: any) { return x && String(x.question || '').trim() })
      if (!its.length) return ''
      return '<section class="sec"><div class="w780"><h2 class="h2 centro">' + rich(d.title || 'Perguntas frequentes') + '</h2><div style="margin-top:26px">' +
        its.map(function(f: any) { return '<details class="faq"><summary>' + rich(f.question) + '</summary><div class="ans">' + rich(f.answer) + '</div></details>' }).join('') +
        '</div></div></section>'
    }

    case 'cta':
      return '<section class="sec sec--dark"><div class="w780 centro">' + olho(d.eyebrow) +
        '<h2 class="h2 h2--grande">' + rich(d.title || 'A decisão é sua.') + '</h2>' +
        (d.subtitle ? '<p class="lead" style="margin-top:14px">' + rich(d.subtitle) + '</p>' : '') +
        '<div style="margin-top:28px">' + btn(d.btnText || ctx.label, d.btnUrl && d.btnUrl !== '#' ? d.btnUrl : '#oferta') + '</div>' +
        (d.note ? '<div class="micro">' + esc(d.note) + '</div>' : '') + '</div></section>'

    case 'image': {
      const img = safeImg(d.image)
      if (!img) return ''
      return '<section class="sec"><div class="w880"><img class="img-x" src="' + esc(img) + '" alt="' + esc(d.caption || '') + '" loading="lazy"/>' + (d.caption ? '<p class="micro centro">' + esc(d.caption) + '</p>' : '') + '</div></section>'
    }

    default:
      return ''
  }
}

export function renderProPage(sections: Section[], opts: RenderOptions): string {
  const dark = opts.theme === 'dark'
  const accent = safeAccent(opts.accent)
  const accent2 = darken(accent, 0.25)
  const [ar, ag, ab] = hexToRgb(accent)
  const pixel = opts.preview ? '' : safePixel(opts.pixelId)
  const title = esc(opts.title || 'Página de vendas')

  const headline = sections.find(function(s) { return s.type === 'headline' })
  const offer = sections.find(function(s) { return s.type === 'offer' })
  const ctx = {
    label: (offer && offer.data.btnText) || (headline && headline.data.btnText) || 'Quero o meu agora',
    url: (offer && offer.data.btnUrl) || '#oferta',
    heroMedia: sections.find(function(s) { return s.type === 'media' }),
  }

  const body = sections.map(function(s) {
    const h = bloco(s, ctx)
    return h ? h.replace(/^<section /, '<section data-sid="' + esc(s.id) + '" ') : h
  }).join('\n')
  const topBar = headline && String(headline.data.topBar || '').trim() ? '<div class="urg">' + esc(headline.data.topBar) + '</div>' : ''

  const pixelHead = pixel
    ? "<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','" + pixel + "');fbq('track','PageView');fbq('track','ViewContent');</script>" +
      '<noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=' + pixel + '&ev=PageView&noscript=1"/></noscript>'
    : ''

  const T = dark
    ? { bg: '#14120d', s1: '#1d1a13', s2: '#1a1711', linha: '#2e2a20', ink: '#f6f4ef', texto: '#d6d0c2', muted: '#a8a08e', escuro: '#0b0a07' }
    : { bg: '#F6F4EF', s1: '#ffffff', s2: '#EFECE4', linha: '#E5E0D5', ink: '#17140E', texto: '#4A4437', muted: '#6B6353', escuro: '#17140E' }

  const css = `
:root{--a:${accent};--a2:${accent2};--ar:${ar},${ag},${ab};--bg:${T.bg};--s1:${T.s1};--s2:${T.s2};--linha:${T.linha};--ink:${T.ink};--texto:${T.texto};--muted:${T.muted};--escuro:${T.escuro};--fonte:'Archivo',system-ui,-apple-system,'Segoe UI',sans-serif}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{background:var(--bg);color:var(--ink);font-family:var(--fonte);line-height:1.55;-webkit-font-smoothing:antialiased;overflow-x:hidden}
img,video{max-width:100%;display:block}
.sec{padding:clamp(56px,8vw,96px) 20px}
.sec--s2{background:var(--s2)}
.sec--dark{background:var(--escuro);color:#F6F4EF}
.sec--dark .lead,.sec--dark .micro{color:#cfc8b8}
.sec--dark strong{color:var(--a)}
.centro{text-align:center}
.w680{max-width:680px;margin:0 auto}.w780{max-width:780px;margin:0 auto}.w880{max-width:880px;margin:0 auto}.w960{max-width:960px;margin:0 auto}.w1020{max-width:1020px;margin:0 auto}
.urg{background:var(--escuro);color:#F6F4EF;text-align:center;font-size:clamp(10.5px,2.8vw,13px);font-weight:800;letter-spacing:.1em;padding:10px 12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.selo{display:inline-block;font-size:11.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-bottom:16px}
.h1{font-size:clamp(30px,6vw,52px);line-height:1.08;font-weight:900;letter-spacing:-.02em;text-wrap:balance}
.h1 strong,.h2 strong{color:var(--a);font-weight:inherit}
.h2{font-size:clamp(26px,4.5vw,38px);line-height:1.15;font-weight:800;letter-spacing:-.01em;text-wrap:balance}
.h2--grande{font-size:clamp(28px,5vw,44px);font-weight:900}
.h2--peq{font-size:clamp(22px,3.6vw,28px)}
.lead{font-size:clamp(16px,2.4vw,19px);line-height:1.5;color:var(--texto);text-wrap:pretty}
.corpo{font-size:clamp(16px,2.2vw,18px);line-height:1.6;color:var(--texto)}
.olho{font-size:12.5px;font-weight:800;letter-spacing:.14em;color:var(--a);margin-bottom:10px;text-transform:uppercase}
.micro{font-size:13px;color:var(--muted);margin-top:12px}
strong{color:var(--ink)}
.heroi{padding-top:clamp(40px,6vw,64px)}
.heroi .lead{margin-top:6px}
.h-mock{margin:26px auto 22px;max-width:620px}
.h-mock img{width:100%;border-radius:18px;box-shadow:0 30px 70px rgba(0,0,0,.18)}
.h-video{position:relative;margin:26px auto 22px;max-width:760px;aspect-ratio:16/9;border-radius:18px;overflow:hidden;background:#000;box-shadow:0 30px 70px rgba(0,0,0,.22)}
.h-video.vvert{max-width:340px;aspect-ratio:9/16}
.h-video video{position:absolute;inset:0;width:100%;height:100%}
.vlink{position:absolute;inset:0;display:block}.vlink img{width:100%;height:100%;object-fit:cover;opacity:.88}
.vplay{position:absolute;left:50%;top:50%;width:74px;height:74px;margin:-37px 0 0 -37px;border-radius:50%;background:var(--a);display:flex;align-items:center;justify-content:center;box-shadow:0 10px 30px rgba(0,0,0,.45)}
.h-cta{margin-top:24px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:56px;padding:16px 34px;border-radius:14px;background:var(--a);color:#fff;font-weight:900;font-size:clamp(15px,2.4vw,18px);letter-spacing:.02em;text-transform:uppercase;text-decoration:none;white-space:nowrap;box-shadow:0 1px 0 rgba(255,255,255,.25) inset,0 -3px 0 rgba(0,0,0,.18) inset,0 12px 28px rgba(var(--ar),.35);transition:transform .2s,background .2s;animation:pulso 2.8s ease-in-out infinite}
.btn:hover{background:var(--a2);transform:translateY(-2px)}
@keyframes pulso{0%,100%{transform:scale(1)}50%{transform:scale(1.02)}}
.faixa{background:var(--escuro);color:#F6F4EF;padding:20px}
.faixa-in{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.fx{display:flex;align-items:center;justify-content:center;gap:10px;font-weight:700;font-size:15px;text-align:left}
.fx-i{flex:none;width:26px;height:26px;border-radius:50%;border:1.5px solid var(--a);color:var(--a);display:flex;align-items:center;justify-content:center;font-size:13px}
.chips{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:28px}
.chip{display:flex;align-items:center;gap:10px;background:var(--s1);border:1px solid var(--linha);border-radius:14px;padding:16px;font-weight:700;font-size:15.5px;text-align:left}
.chip-x{flex:none;width:24px;height:24px;border-radius:50%;background:rgba(220,38,38,.12);color:#dc2626;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900}
.fecho-p{margin-top:26px}
.card{background:var(--s1);border:1px solid var(--linha);border-radius:18px;box-shadow:0 10px 30px rgba(0,0,0,.06)}
.passos{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;margin-top:30px;text-align:left}
.passo{padding:22px}
.num{width:40px;height:40px;border-radius:12px;background:var(--a);color:#fff;font-weight:900;display:flex;align-items:center;justify-content:center;margin-bottom:12px}
.passo b{display:block;font-size:17px;line-height:1.3}
.passo p{color:var(--texto);font-size:15px;margin-top:6px}
.lista{list-style:none;margin-top:28px;display:grid;gap:14px}
.lista li{display:flex;gap:14px;align-items:flex-start;background:var(--s1);border:1px solid var(--linha);border-radius:16px;padding:18px 20px}
.lista b{font-size:17px;display:block}
.lista p{color:var(--texto);font-size:15px;margin-top:3px}
.ok{flex:none;width:26px;height:26px;border-radius:50%;background:var(--a);color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900;margin-top:1px}
.quem{display:grid;gap:12px;margin-top:28px}
.quem-i{display:flex;gap:14px;align-items:flex-start;padding:18px 20px}
.quem-i b{font-size:17px;display:block}
.quem-i p{color:var(--texto);font-size:15px;margin-top:3px}
.badge{display:inline-block;background:var(--a);color:#fff;font-size:12px;font-weight:800;letter-spacing:.1em;padding:8px 18px;border-radius:999px}
.bonus{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px;margin-top:30px;text-align:left}
.bn{overflow:hidden}
.bn-capa{aspect-ratio:3/2;background:var(--s2);overflow:hidden}
.bn-capa img{width:100%;height:100%;object-fit:cover}
.bn-vazia{display:flex;align-items:center;justify-content:center;font-size:44px}
.bn-tx{padding:18px}
.bn-num{font-size:11.5px;font-weight:800;letter-spacing:.12em;color:var(--a);margin-bottom:6px}
.bn-tx b{display:block;font-size:17px;line-height:1.3}
.bn-tx p{color:var(--texto);font-size:14.5px;margin-top:6px}
.bn-val{margin-top:10px;font-size:13.5px;color:var(--muted)}
.bn-val span{color:var(--a);font-weight:800}
.depo{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;margin-top:28px;text-align:left}
.dp{padding:22px}
.dp p{color:var(--texto);font-size:15.5px}
.who{display:flex;gap:12px;align-items:center;margin-top:14px}
.who b{display:block;font-size:14px}.who span{font-size:13px;color:var(--muted)}
.av{width:40px;height:40px;border-radius:50%;background:var(--a);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center}
.plano{margin-top:28px;padding:30px 26px}
.pilha{text-align:left;border-bottom:1px dashed var(--linha);padding-bottom:16px;margin-bottom:16px}
.pilha-t{font-size:12.5px;font-weight:800;letter-spacing:.12em;color:var(--muted);text-transform:uppercase;margin-bottom:10px}
.pl{display:flex;justify-content:space-between;gap:12px;padding:7px 0;font-size:15.5px;font-weight:600}
.pl s{color:var(--muted);font-weight:500;white-space:nowrap}
.inc{list-style:none;text-align:left;display:grid;gap:10px;margin-bottom:18px}
.inc li{display:flex;gap:12px;align-items:flex-start;font-size:16px}
.ancora{font-size:16px;color:var(--muted);font-weight:700}
.ancora s{color:#dc2626}
.por{font-size:14px;color:var(--muted);margin-top:2px}
.preco{font-size:clamp(58px,13vw,84px);font-weight:900;line-height:1;letter-spacing:-.03em;color:var(--ink);margin:6px 0 20px}
.cifrao{font-size:46%;vertical-align:top;position:relative;top:.25em;margin-right:4px;letter-spacing:0}
.plano .btn{width:100%}
.selos{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 16px;margin-top:16px;font-size:13px;color:var(--muted);font-weight:600}
.pos{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:22px}
.pos-i{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:13.5px;font-weight:700;color:var(--texto)}
.pos-i b{width:32px;height:32px;border-radius:50%;border:2px solid var(--a);color:var(--a);display:flex;align-items:center;justify-content:center}
.garantia{padding:30px 26px}
.g-selo{width:104px;height:104px;margin:0 auto 16px;border-radius:50%;background:var(--a);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 0 0 6px rgba(var(--ar),.18)}
.g-selo b{font-size:38px;line-height:1;font-weight:900}.g-selo span{font-size:12px;font-weight:800;letter-spacing:.14em}
.faq{background:var(--s1);border:1px solid var(--linha);border-radius:14px;margin-bottom:10px;overflow:hidden}
.faq summary{list-style:none;cursor:pointer;padding:18px 20px;font-weight:700;font-size:16.5px;display:flex;justify-content:space-between;gap:14px;align-items:center}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:'+';flex:none;font-size:24px;color:var(--a);transition:transform .3s}
.faq[open] summary::after{transform:rotate(45deg)}
.ans{padding:0 20px 18px;color:var(--texto)}
.img-x{width:100%;border-radius:18px}
footer{background:var(--escuro);color:#a8a08e;text-align:center;padding:26px 20px;font-size:12.5px;line-height:1.7;border-top:1px solid rgba(255,255,255,.08)}
@media(max-width:760px){.faixa-in{grid-template-columns:repeat(2,1fr)}.fx{justify-content:flex-start;font-size:14px}.chips{grid-template-columns:repeat(2,1fr)}.chip{font-size:14px;padding:14px 12px}.btn{padding:16px 22px;width:100%;max-width:440px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`

  const script = `
(function(){
var d=document,w=window;
var q=(w.location.search||'').replace(/^\\?/,'');
if(q){var keep=q.split('&').filter(function(p){return /^(utm_|fbclid|gclid|src=|sck=|xcod=)/i.test(p)});if(keep.length){d.querySelectorAll('a[data-cta]').forEach(function(a){var h=a.getAttribute('href');if(h&&h!=='#'&&/^https?:/i.test(h)){a.setAttribute('href',h+(h.indexOf('?')>-1?'&':'?')+keep.join('&'))}})}}
d.querySelectorAll('a[data-cta]').forEach(function(a){a.addEventListener('click',function(){var h=a.getAttribute('href')||'';if(w.fbq&&/^https?:/i.test(h)){var p=a.getAttribute('data-price');var o=p?{value:Number(p),currency:'BRL'}:{};w.fbq('track','InitiateCheckout',o)}})});
})();
`
  const previewScript = `
window.addEventListener('message',function(e){var m=e.data||{};if(m.type==='scrollTo'){var el=document.querySelector('[data-sid="'+String(m.id).replace(/"/g,'')+'"]');if(el){window.scrollTo({top:el.getBoundingClientRect().top+window.scrollY-10,behavior:'instant'})}}});
`

  return '<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n<meta charset="UTF-8"/>\n' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"/>\n' +
    '<title>' + title + '</title>\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com"/><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>' +
    '<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;700;800;900&display=swap" rel="stylesheet"/>\n' +
    '<style>' + css + '</style>\n' + pixelHead + '\n</head>\n<body>\n' +
    topBar + '\n' + body + '\n' +
    '<footer>' + title + '<br>© ' + new Date().getFullYear() + ' Todos os direitos reservados.<br>A reprodução não autorizada é crime (Lei 9.610/98).</footer>\n' +
    '<script>' + script + '</script>\n' +
    (opts.preview ? '<script>' + previewScript + '</script>\n' : '') + '</body>\n</html>'
}
