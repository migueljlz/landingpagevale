// Al tocar a una chica, su foto crece hasta ser la de su ficha (y al volver regresa a su tarjeta).
// Usa las transiciones entre páginas del navegador (Chrome 126+, Safari 18.2+); en los demás la página abre normal.
// Va como script suelto porque tiene que estar listo antes de que se pinte la página nueva.
// Las tarjetas se marcan con data-chica="<id>" y la foto de la ficha con data-ficha.
const script = `(function(){
  var KEY="mf_vt", NAME="foto-chica", last=null;
  function ficha(u){ try{ var x=new URL(u,location.href), m=x.pathname.match(/^\\/chica\\/([\\w-]+)$/); return x.origin===location.origin&&m?m[1]:null }catch(e){ return null } }
  function seen(el){ var r=el.getBoundingClientRect(); return r.width>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth }
  function card(id){
    if(!id) return null;
    if(last&&last.isConnected&&last.getAttribute("data-chica")===id&&seen(last)) return last.querySelector("img");
    var all=document.querySelectorAll('[data-chica="'+id+'"]');
    for(var i=0;i<all.length;i++) if(seen(all[i])) return all[i].querySelector("img");
    return null;
  }
  function hero(){ var el=document.querySelector("[data-ficha] img"); return el&&seen(el)?el:null }
  function mark(el,vt){
    if(!el) return;
    el.style.viewTransitionName=NAME;
    function off(){ el.style.viewTransitionName="" }
    vt.finished.then(off,off);
  }
  addEventListener("click",function(e){
    var c=e.target.closest&&e.target.closest("[data-chica]");
    if(!c) return;
    last=c;
    try{ sessionStorage.setItem(KEY,c.getAttribute("data-chica")) }catch(_){}
  },true);
  addEventListener("pageswap",function(e){
    if(!e.viewTransition) return;
    var a=e.activation, to=a&&a.entry?ficha(a.entry.url):last&&last.getAttribute("data-chica");
    mark(card(to)||hero(),e.viewTransition);
  });
  addEventListener("pagereveal",function(e){
    if(!e.viewTransition) return;
    if(ficha(location.href)) return mark(hero(),e.viewTransition);
    var a=window.navigation&&navigation.activation, from=a&&a.from?ficha(a.from.url):null;
    if(!a) try{ from=sessionStorage.getItem(KEY) }catch(_){}
    mark(card(from),e.viewTransition);
  });
})()`;

export default function PageMotion() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
