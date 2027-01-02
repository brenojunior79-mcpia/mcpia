import { MARCA_VIVA } from '@/lib/paginaViva'

// Aviso para quando a tela nao "liga" no aparelho do aluno (caso de 01/01/2027: o navegador de uma aluna abria a tela de entrar,
// mas deixava de baixar parte dos arquivos do site; o botao "Entrar" so recarregava a pagina, sem aviso nenhum, e nada chegava ao sistema).
//
// Este arquivo NAO pode virar 'use client' nem depender dos arquivos do site: o aviso e o programinha abaixo vao escritos
// dentro da propria pagina, justamente para funcionar quando o resto nao carregou. Por isso o programinha e simples e antigo (var, function).
// A tela avisa que ligou com marcarPaginaViva() (lib/paginaViva.ts). Enquanto nao ligar:
//   - tocar no botao nao recarrega mais a pagina (o que a pessoa escreveu fica) e aparece "so um instante";
//   - 5 segundos depois de o navegador terminar de baixar tudo (ou 30 segundos no total, para internet lenta) aparece o aviso completo;
//   - "Tentar de novo" baixa os arquivos do site outra vez, sem usar a copia guardada no aparelho, e recarrega a pagina;
//   - 8 segundos depois do aviso, a pagina conta para /api/pagina-nao-carregou quais arquivos faltaram (sem dado do aluno).
// Se a pagina ligar depois, o aviso some sozinho.

const PROGRAMA = `(function(){
var d=document,raiz=d.documentElement,caixa=d.getElementById('aviso-nao-carregou');
if(!caixa)return;
var ESPERA=5000,TETO=30000,CONTA=8000;
var inicio=Date.now(),pronta=0,parou=0,contou=false,mostra='',falhas=[],erros=[];
function viva(){return raiz.getAttribute('${MARCA_VIVA}')==='1'}
function fase(n){if(mostra===n)return;mostra=n;var f=caixa.querySelectorAll('[data-fase]');for(var i=0;i<f.length;i++){f[i].style.display=f[i].getAttribute('data-fase')===n?'block':'none'}caixa.style.display='block'}
function nome(u){try{return String(u).split('?')[0].split('/_next/static/')[1]||''}catch(e){return ''}}
function erro(m){try{if(m&&erros.length<2)erros.push(String(m).slice(0,140))}catch(x){}}
function arquivos(){var s=d.getElementsByTagName('script'),l=[],i;for(i=0;i<s.length;i++){if(s[i].src&&!s[i].noModule&&nome(s[i].src))l.push(s[i].src)}return l}
window.addEventListener('error',function(e){try{var t=e&&e.target;if(t&&t.tagName==='SCRIPT'&&t.src){var n=nome(t.src);if(n&&falhas.length<12)falhas.push(n)}else if(e&&e.message){erro(e.message)}}catch(x){}},true);
window.addEventListener('unhandledrejection',function(e){try{var r=e&&e.reason;erro(r&&r.message?r.message:r)}catch(x){}});
function contar(){try{
var arq=[],mapa={},i,n,v,l=arquivos();
var ent=(window.performance&&performance.getEntriesByType)?performance.getEntriesByType('resource'):[];
for(i=0;i<ent.length;i++){n=nome(ent[i].name);if(n)mapa[n]=ent[i]}
for(i=0;i<l.length&&arq.length<14;i++){n=nome(l[i]);v=mapa[n];arq.push(n+':'+(v?((v.responseStatus||0)+':'+(v.decodedBodySize||0)):'sem'))}
var corpo=JSON.stringify({p:location.pathname,arq:arq,falhas:falhas,erros:erros,next:(window.next&&window.next.version)||'',wp:(window.webpackChunk_N_E||[]).length,seg:Math.round((Date.now()-inicio)/1000)});
if(navigator.sendBeacon){navigator.sendBeacon('/api/pagina-nao-carregou',corpo)}else{var x=new XMLHttpRequest();x.open('POST','/api/pagina-nao-carregou',true);x.send(corpo)}
}catch(e){}}
function deveParar(){var agora=Date.now();if(!pronta&&d.readyState==='complete')pronta=agora;return (pronta>0&&agora-pronta>=ESPERA)||agora-inicio>=TETO}
d.addEventListener('submit',function(e){if(viva())return;e.preventDefault();fase(deveParar()?'parou':'aguarde')},true);
var botao=caixa.querySelector('[data-tentar]');
if(botao)botao.addEventListener('click',function(e){
if(!window.fetch||!window.Promise)return;
e.preventDefault();
if(botao.getAttribute('data-indo'))return;
botao.setAttribute('data-indo','1');botao.textContent='Carregando...';
var l=arquivos(),ps=[],i,foi=false;
function ir(){if(foi)return;foi=true;location.reload()}
for(i=0;i<l.length;i++){ps.push(fetch(l[i],{cache:'reload'}).then(function(r){return r.text()}).catch(function(){}))}
setTimeout(ir,12000);
Promise.all(ps).then(ir,ir);
});
var t=setInterval(function(){
if(viva()){clearInterval(t);caixa.style.display='none';return}
if(deveParar()){if(!parou)parou=Date.now();fase('parou');if(!contou&&Date.now()-parou>=CONTA){contou=true;contar()}}
},500);
})();`

const caixa: React.CSSProperties = {
  position: 'fixed', top: 12, left: 12, right: 12, zIndex: 100000, maxWidth: 460, margin: '0 auto',
  background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border2)', borderRadius: 'var(--radius-lg)',
  boxShadow: 'var(--shadow-lg)', padding: '16px 18px', fontSize: 15, lineHeight: 1.5, textAlign: 'left',
}

// tela: 'entrar' = tela de login; 'senha' = tela de criar a senha nova (aberta pelo link que a pessoa recebeu)
export default function AvisoNaoCarregou({ tela }: { tela: 'entrar' | 'senha' }) {
  const entrar = tela === 'entrar'
  return (
    <>
      <div id="aviso-nao-carregou" role="alert" style={{ ...caixa, display: 'none' }}>
        <div data-fase="aguarde" style={{ display: 'none' }}>
          <strong>Só um instante.</strong> A página ainda está terminando de abrir. Espere este aviso sumir e toque no botão de novo.
        </div>
        <div data-fase="parou" style={{ display: 'none' }}>
          <div style={{ fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: 18, lineHeight: 1.25, marginBottom: 8 }}>Esta página não abriu por completo</div>
          <p style={{ margin: '0 0 10px', color: 'var(--text2)' }}>
            O navegador do seu aparelho não carregou tudo, e por isso os botões não funcionam.
            {entrar ? ' Não é problema no seu e-mail nem na sua senha.' : ''} Faça assim:
          </p>
          <ol style={{ margin: '0 0 14px', paddingLeft: 20, color: 'var(--text2)' }}>
            <li>Toque em <strong>Tentar de novo</strong>, aqui embaixo.</li>
            <li>Se o aviso voltar, abra a loja de aplicativos do celular, procure o seu navegador (por exemplo, Chrome) e toque em <strong>Atualizar</strong>.</li>
            {entrar
              ? <li>Ou entre por outro celular ou por um computador, com o mesmo e-mail e a mesma senha.</li>
              : <li>Ou abra este mesmo link em outro celular ou em um computador.</li>}
          </ol>
          <a
            href=""
            data-tentar="1"
            style={{ display: 'block', textAlign: 'center', background: 'var(--accent)', color: '#fff', fontWeight: 800, textDecoration: 'none', borderRadius: 'var(--radius-md)', padding: '13px 14px' }}
          >
            Tentar de novo
          </a>
        </div>
      </div>
      <noscript>
        <div role="alert" style={caixa}>
          <strong>Esta página não funciona neste navegador.</strong> Abra o site em outro navegador (por exemplo, Chrome), em outro celular ou em um computador.
        </div>
      </noscript>
      <script dangerouslySetInnerHTML={{ __html: PROGRAMA }} />
    </>
  )
}
