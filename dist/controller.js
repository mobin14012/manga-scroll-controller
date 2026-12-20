"use strict";(()=>{var p=Object.freeze({version:1,scrollDistance:80,scrollMode:"direct",autoRepeat:!0,initialDelay:350,repeatInterval:100,smoothScrolling:!1,position:null,minimized:!1,theme:"dark",opacity:.9,size:"normal"}),F={scrollDistance:[10,1e3],initialDelay:[150,1500],repeatInterval:[50,500],opacity:[.75,1]};function M(r){return r!==null&&typeof r=="object"&&!Array.isArray(r)?r:{}}function T(r){let t=M(r);if(t.version!==void 0&&t.version!==0&&t.version!==1)return{...p};let e=l=>{let c=t[l],[d,u]=F[l];return typeof c!="number"||!Number.isFinite(c)||c<d||c>u?p[l]:l==="opacity"?Math.round(c*100)/100:Math.round(c)},n=(l,c)=>{let d=t[l];return c.includes(d)?d:p[l]},o=l=>typeof t[l]=="boolean"?t[l]:p[l],{x:i,y:a}=M(t.position),s=l=>typeof l=="number"&&Number.isFinite(l)&&l>=0&&l<=1e5;return{version:1,scrollDistance:e("scrollDistance"),scrollMode:n("scrollMode",["direct","keyboard","hybrid"]),autoRepeat:o("autoRepeat"),initialDelay:e("initialDelay"),repeatInterval:e("repeatInterval"),smoothScrolling:o("smoothScrolling"),position:s(i)&&s(a)?{x:i,y:a}:null,minimized:o("minimized"),theme:n("theme",["dark","light","system"]),opacity:e("opacity"),size:n("size",["small","normal","large"])}}async function N(){return T(await chrome.storage.local.get(Object.keys(p)))}async function L(r){let t=T({...r,version:1}),e={version:t.version};for(let n of Object.keys(t))Object.hasOwn(r,n)&&(e[n]=t[n]);await chrome.storage.local.set(e)}function R(r,t){let e=0,n=()=>{let i=++e;N().then(a=>{i===e&&r(a)},()=>{i===e&&t()})},o=(i,a)=>{a==="local"&&Object.keys(i).some(s=>Object.hasOwn(p,s))&&n()};return chrome.storage.onChanged.addListener(o),n(),()=>{e++,chrome.storage.onChanged.removeListener(o)}}var C=`*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }

section {
  --ink: #f8f5ff;
  --muted: #c7badb;
  --glass: 30 25 41;
  --accent: #d2bdff;
  --accent-ink: #221638;
  --line: rgb(232 218 255 / 24%);
  --key: rgb(248 245 255 / 10%);
  --hover: #ebe0ff;
  --height: 46px;
  position: absolute;
  inline-size: 150px;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: 17px;
  color: var(--ink);
  background: rgb(var(--glass) / var(--glass-opacity, .9));
  box-shadow: 0 5px 20px #10091e52;
  backdrop-filter: blur(12px);
  font: 600 14px/1.25 system-ui, sans-serif;
  letter-spacing: normal;
  text-align: start;
  user-select: none;
  pointer-events: auto;
  overflow: auto;
  overscroll-behavior: contain;
}

section[data-theme="light"] {
  --ink: #21172f;
  --muted: #4e4163;
  --glass: 250 246 255;
  --accent: #55338d;
  --accent-ink: #fff;
  --line: rgb(43 26 70 / 30%);
  --key: rgb(51 26 87 / 9%);
  --hover: #442775;
}

@media (prefers-color-scheme: light) {
  section[data-theme="system"] {
    --ink: #21172f;
    --muted: #4e4163;
    --glass: 250 246 255;
    --accent: #55338d;
    --accent-ink: #fff;
    --line: rgb(43 26 70 / 30%);
    --key: rgb(51 26 87 / 9%);
    --hover: #442775;
  }
}

section[data-size="small"] { --height: 44px; inline-size: 130px; }
section[data-size="large"] { --height: 56px; inline-size: 180px; }
section[data-minimized] { inline-size: max-content; padding: 3px; border-radius: 14px; }
section[data-dragging] { box-shadow: 0 0 0 2px var(--accent), 0 8px 25px #10091e66; }

#expanded { display: grid; gap: 5px; }
.tools { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2px; }
button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-inline-size: 0;
  margin: 0;
  padding: 0 2px;
  color: inherit;
  background: var(--key);
  border: 1px solid transparent;
  border-radius: 10px;
  font: inherit;
  cursor: pointer;
  touch-action: none;
  transition: background-color 140ms, border-color 140ms;
}
button svg {
  inline-size: 18px;
  block-size: 18px;
  flex: 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  pointer-events: none;
}
button:focus-visible { outline: 2px solid var(--ink); outline-offset: -3px; }
button:hover, button[data-pressed] { border-color: var(--line); background: var(--line); }
.tools button { min-block-size: 38px; color: var(--muted); background: transparent; }
.tools button:hover { background: var(--key); color: var(--ink); }
#drag { cursor: grab; }
[data-dragging] #drag { cursor: grabbing; color: var(--ink); }
#up, #down {
  min-block-size: var(--height);
  letter-spacing: .11em;
  font-weight: 750;
  font-size: 12px;
}
#down, #restore { color: var(--accent-ink); background: var(--accent); }
#down:hover, #down[data-pressed], #restore:hover { background: var(--hover); }
#down:focus-visible, #restore:focus-visible { outline-color: var(--accent-ink); }
#restore { inline-size: var(--height); min-block-size: var(--height); max-inline-size: 100%; }
.status { margin: 3px 2px 2px; color: var(--muted); font-size: 11px; overflow-wrap: anywhere; }

@media (prefers-reduced-motion: reduce) {
  button { transition: none; }
}
`;var P="http://www.w3.org/2000/svg",j={up:"m5 14 7-7 7 7",down:"m5 10 7 7 7-7",drag:"M5 9h14M5 15h14",settings:"M4 7h16M4 17h16M9 4v6m6 4v6",minimize:"M6 12h12",restore:"m7 9 5-5 5 5M7 15l5 5 5-5"};function m(r,t,e){let n=document.createElement("button");n.type="button",n.id=r,n.title=t,n.setAttribute("aria-label",t);let o=document.createElementNS(P,"svg");o.setAttribute("viewBox","0 0 24 24"),o.setAttribute("aria-hidden","true");let i=document.createElementNS(P,"path");return i.setAttribute("d",j[r]),o.append(i),n.append(o),e&&n.append(e),n}function z(r){let t=r.attachShadow({mode:"closed"}),e=new CSSStyleSheet;e.replaceSync(C),t.adoptedStyleSheets=[e];let n=document.createElement("section");n.setAttribute("aria-label","Manga Scroll Controller");let o=document.createElement("div");o.id="expanded";let i=document.createElement("div");i.className="tools";let a=m("drag","Move controller");a.title="Drag to move, or use the arrow keys";let s=m("settings","Open scroll settings");s.setAttribute("aria-haspopup","dialog");let l=m("minimize","Minimize controller");l.setAttribute("aria-controls",o.id);let c=m("restore","Restore scroll controller");c.setAttribute("aria-controls",o.id),c.setAttribute("aria-expanded","false");let d=m("up","Scroll up","UP"),u=m("down","Scroll down","DOWN"),h=document.createElement("div");h.id="status",h.className="status",h.setAttribute("role","status"),h.hidden=!0,i.append(a,s,l),o.append(i,d,u,h),n.append(o,c),t.append(n);for(let O of["pointerdown","pointerup","pointermove","pointercancel","click","dblclick","mousedown","mouseup","keydown","keyup","touchstart","touchend","touchmove","wheel"])n.addEventListener(O,B=>B.stopPropagation());return{root:t,panel:n,expanded:o,status:h,drag:a,settings:s,minimize:l,restore:c,up:d,down:u}}function I(r,t,e,n){return{x:Math.min(Math.max(r.x,t.x),t.x+Math.max(0,t.width-e)),y:Math.min(Math.max(r.y,t.y),t.y+Math.max(0,t.height-n))}}var D={ArrowUp:{x:0,y:-16},ArrowDown:{x:0,y:16},ArrowLeft:{x:-16,y:0},ArrowRight:{x:16,y:0}},v=class{constructor(t,e,n,o,i){this.handle=t;this.panel=e;this.place=n;this.save=o;let a={signal:i};t.addEventListener("pointerdown",s=>{if(!s.isTrusted||!s.isPrimary||s.button!==0||this.drag)return;s.preventDefault();let l=e.getBoundingClientRect();try{t.setPointerCapture(s.pointerId)}catch{return}this.drag={pointer:s.pointerId,offset:{x:s.clientX-l.left,y:s.clientY-l.top}},e.dataset.dragging=""},a),t.addEventListener("pointermove",s=>{!s.isTrusted||this.drag?.pointer!==s.pointerId||(this.point=n({x:s.clientX-this.drag.offset.x,y:s.clientY-this.drag.offset.y}))},a),t.addEventListener("pointerup",s=>{s.isTrusted&&this.drag?.pointer===s.pointerId&&this.stop(!0)},a);for(let s of["pointercancel","lostpointercapture"])t.addEventListener(s,l=>{l.isTrusted&&this.drag?.pointer===l.pointerId&&this.stop(!1)},a);t.addEventListener("keydown",s=>{let l=D[s.key];if(!s.isTrusted||!Object.hasOwn(D,s.key))return;s.preventDefault();let{left:c,top:d}=e.getBoundingClientRect();o(n({x:c+l.x,y:d+l.y}))},a)}handle;panel;place;save;drag=null;point=null;stop(t){if(!this.drag)return;let{pointer:e}=this.drag,n=this.point;this.drag=this.point=null,delete this.panel.dataset.dragging,this.handle.hasPointerCapture(e)&&this.handle.releasePointerCapture(e),n&&(t?this.save(n):this.place())}};var U=new Set(["auto","scroll","hidden","overlay"]),K='nav, aside, [role="navigation"], [role="menu"], [role="listbox"], [role="toolbar"], input, textarea, select, [contenteditable]:not([contenteditable="false"])';function g(r){let t=r.getRootNode();return r.parentElement??(t instanceof ShadowRoot?t.host:null)}function W(r,t,e){let n=Math.min(t,r.right)-Math.max(0,r.left),o=Math.min(e,r.bottom)-Math.max(0,r.top);return n>=48&&o>=48?n*o:0}function f(r,t){if(r===t||!r.isConnected||r===document.scrollingElement||r.clientWidth<128||r.clientHeight<96||r.scrollHeight-r.clientHeight<=1||r===document.body&&getComputedStyle(document.documentElement).overflowY==="visible"||!U.has(getComputedStyle(r).overflowY)||!r.checkVisibility({checkOpacity:!0,checkVisibilityCSS:!0}))return 0;for(let e=r;e;e=g(e))if(e===t||e.matches(K))return 0;return W(r.getBoundingClientRect(),window.innerWidth,window.innerHeight)}function A(r,t){for(let e=r;e;e=g(e))if(f(e,t))return e;return null}function V(r){let t=[document],e=null,n=0;for(let o of t)for(let i of o.querySelectorAll("*")){i.shadowRoot&&t.push(i.shadowRoot);let a=f(i,r);a>n&&(e=i,n=a)}return e}var b=class{constructor(t){this.host=t}host;active=null;interaction=null;cached=null;dirty=!0;lastScan=-1/0;route=location.href;scrollIntentUntil=0;start(t){let e={signal:t,capture:!0,passive:!0},n=a=>a.isTrusted&&!a.composedPath().includes(this.host),o=a=>{if(!n(a))return;this.checkRoute();let s=a.composedPath()[0];s instanceof Element&&(this.interaction=s,this.scrollIntentUntil=performance.now()+900,this.active=A(s,this.host)??this.active)};document.addEventListener("pointerdown",o,e),document.addEventListener("wheel",o,e),document.addEventListener("touchstart",o,e),document.addEventListener("scroll",a=>{if(!n(a)||performance.now()>this.scrollIntentUntil)return;let s=a.target===document?document.scrollingElement:a.target;s instanceof Element&&(s===document.scrollingElement&&s.scrollHeight>s.clientHeight+1?this.active=s:f(s,this.host)&&(this.active=s))},e),window.addEventListener("resize",()=>{this.dirty=!0},e),window.addEventListener("pageshow",()=>this.reset(),e);let i=new MutationObserver(()=>{this.dirty=!0});i.observe(document.documentElement,{childList:!0,subtree:!0,attributes:!0,attributeFilter:["class","style","hidden","aria-hidden","open"]}),document.addEventListener("load",()=>{this.dirty=!0},e),t.addEventListener("abort",()=>{i.disconnect(),this.reset()},{once:!0})}get(){this.checkRoute();let t=document.scrollingElement;if(this.active===t&&t&&t.scrollHeight-t.clientHeight>1)return t;if(this.active&&f(this.active,this.host))return this.active;if(this.active=null,this.interaction?.isConnected){if(this.active=A(this.interaction,this.host),this.active)return this.active}else this.interaction=null;this.cached&&!f(this.cached,this.host)&&(this.cached=null,this.lastScan=-1/0,this.dirty=!0);let e=performance.now();return this.dirty&&e-this.lastScan>=300&&(this.cached=V(this.host),this.lastScan=e,this.dirty=!1),this.cached??t??window}checkRoute(){this.route!==location.href&&(this.route=location.href,this.reset())}reset(){this.active=this.interaction=this.cached=null,this.scrollIntentUntil=0,this.lastScan=-1/0,this.dirty=!0}};var X='input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="spinbutton"]';function E(r,t){if(!r.isConnected||r===document.body||r===document.documentElement)return!1;for(let e=r;e;e=g(e))if(e===t||e.matches(X))return!1;return!0}var y=class{constructor(t){this.host=t}host;previous=null;start(t){document.addEventListener("focusin",e=>{e.isTrusted&&!e.composedPath().includes(this.host)&&this.rememberFocus()},{signal:t,capture:!0}),this.rememberFocus()}rememberFocus(){let t=document.activeElement;for(;t?.shadowRoot?.activeElement;)t=t.shadowRoot.activeElement;t&&t!==this.host&&t!==document.body&&t!==document.documentElement&&(this.previous=E(t,this.host)?t:null)}dispatch(t,e){this.rememberFocus();let n=this.previous&&E(this.previous,this.host)?this.previous:e&&E(e,this.host)?e:document.body??document,o=t==="down"?"ArrowDown":"ArrowUp",i={key:o,code:o,bubbles:!0,cancelable:!0,composed:!0};n.dispatchEvent(new KeyboardEvent("keydown",i)),n.dispatchEvent(new KeyboardEvent("keyup",i))}};var w=class{timer;token=0;start(t,e){this.stop();let n=this.token,o=()=>{this.timer=void 0,e(!0),n===this.token&&(this.timer=setTimeout(o,t.repeatInterval))};e(!1),t.autoRepeat&&n===this.token&&(this.timer=setTimeout(o,t.initialDelay))}stop(){this.token++,clearTimeout(this.timer),this.timer=void 0}};var $=110;function q(r,t){return r==="down"?t:-t}function k(r){return r instanceof Element?r:document.scrollingElement}function _(r,t){let e=r&&r!==document.scrollingElement?r.getBoundingClientRect():null,n=Math.max(0,e?.left??0),o=Math.max(0,e?.top??0),i=(n+Math.min(window.innerWidth-1,e?.right??window.innerWidth))/2,a=(o+Math.min(window.innerHeight-1,e?.bottom??window.innerHeight))/2,s=document.elementsFromPoint(i,a).find(l=>l!==t);return{x:i,y:a,element:s,rect:s?.getBoundingClientRect()}}function G(r,t){let e=k(r),n=new Map;for(let d=e;d;d=g(d))n.set(d,d.scrollTop);let o=document.scrollingElement;o&&!n.has(o)&&n.set(o,o.scrollTop);let{x:i,y:a,element:s,rect:l}=_(e,t),c=window.scrollY;return()=>{if(Math.abs(window.scrollY-c)>.5)return!0;for(let[u,h]of n)if(!u.isConnected||Math.abs(u.scrollTop-h)>.5)return!0;if(!s||!l)return!1;let d=s.getBoundingClientRect();return!s.isConnected||Math.abs(d.top-l.top)>.5||Math.abs(d.left-l.left)>.5||document.elementsFromPoint(i,a).find(u=>u!==t)!==s}}var x=class{constructor(t,e,n,o){this.targets=t;this.keyboard=e;this.host=n;this.announce=o}targets;keyboard;host;announce;pending=null;clicks=[];step(t,e,n){if(!this.host.isConnected||document.hidden)return;let o=this.targets.get();if(e.scrollMode==="direct"){this.direct(o,t,e,n);return}let i=k(o);if(e.scrollMode==="keyboard"){this.announce(""),this.keyboard.dispatch(t,i);return}if(this.pending){!n&&this.clicks.length<6&&this.clicks.push({direction:t,settings:e});return}let a=G(o,this.host),s=location.href;this.announce(""),this.pending={repeated:n,timer:window.setTimeout(()=>{if(this.pending=null,!this.host.isConnected||document.hidden||s!==location.href){this.clicks.length=0;return}a()||this.direct(this.targets.get(),t,e,n),this.nextClick()},$)},this.keyboard.dispatch(t,i)}nextClick(){let t=this.clicks.shift();t&&this.step(t.direction,t.settings,!1)}cancel(t=!1){t||(this.clicks.length=0),!(!this.pending||t&&!this.pending.repeated)&&(clearTimeout(this.pending.timer),this.pending=null,t&&this.nextClick())}direct(t,e,n,o){let i=k(t),a=i?i.scrollHeight-i.clientHeight:(document.documentElement?.scrollHeight??0)-window.innerHeight,s=i?.scrollTop??window.scrollY;if(a<=1)return this.announce("No scrollable area");if(e==="up"?s<=.5:s>=a-.5)return this.announce(e==="up"?"Start of reading area":"End of reading area");this.announce("");let l=n.smoothScrolling&&!o&&!matchMedia("(prefers-reduced-motion: reduce)").matches,c={top:q(e,n.scrollDistance),left:0,behavior:l?"smooth":"instant"};t===document.scrollingElement?window.scrollBy(c):t.scrollBy(c)}};var S=class{host=document.createElement("div");lifecycle=new AbortController;ui=z(this.host);repeat=new w;engine;drag;unwatch;settings={...p};press=null;constructor(){this.host.id="manga-scroll-controller-extension-host";let{signal:t}=this.lifecycle,e={signal:t},n=new y(this.host),o=new b(this.host);this.engine=new x(o,n,this.host,i=>this.announce(i)),this.drag=new v(this.ui.drag,this.ui.panel,i=>this.place(i),i=>this.update({position:i}),t),this.ui.panel.hidden=!0,this.mount(),o.start(t),n.start(t),this.bindScroll(this.ui.up,"up"),this.bindScroll(this.ui.down,"down"),this.ui.minimize.addEventListener("click",i=>{i.isTrusted&&(this.pause(),this.update({minimized:!0}),this.ui.restore.focus({preventScroll:!0}))},e),this.ui.restore.addEventListener("click",i=>{i.isTrusted&&(this.update({minimized:!1}),this.ui.down.focus({preventScroll:!0}))},e),this.ui.settings.addEventListener("click",i=>{i.isTrusted&&this.openSettings()},e),window.addEventListener("pointerup",i=>{i.isTrusted&&i.pointerId===this.press?.pointer&&this.stopPress()},{...e,capture:!0}),window.addEventListener("pointercancel",i=>{i.isTrusted&&i.pointerId===this.press?.pointer&&this.pause()},{...e,capture:!0}),window.addEventListener("blur",i=>{i.isTrusted&&this.pause()},e),window.addEventListener("pagehide",()=>this.pause(),e),window.addEventListener("pageshow",()=>this.mount(),e),document.addEventListener("visibilitychange",()=>{document.hidden&&this.pause()},e),document.addEventListener("fullscreenchange",()=>{this.pause(),this.mount()},e),window.addEventListener("resize",()=>this.place(),e),window.visualViewport?.addEventListener("resize",()=>this.place(),e),window.visualViewport?.addEventListener("scroll",()=>this.place(),e),this.unwatch=R(i=>{let a=this.settings;(i.minimized||i.scrollMode!==a.scrollMode||i.autoRepeat!==a.autoRepeat||i.scrollDistance!==a.scrollDistance||i.initialDelay!==a.initialDelay||i.repeatInterval!==a.repeatInterval||i.smoothScrolling!==a.smoothScrolling)&&this.pause(),this.settings=i,this.ui.panel.hidden=!1,this.render()},()=>{this.ui.panel.hidden=!1,this.render(),this.announce("Could not load settings")})}close(){this.pause(),this.lifecycle.abort(),this.unwatch(),this.host.remove()}mount(){let t=document.fullscreenElement,e=t&&!t.matches("video, audio, iframe, img, object, embed, canvas")?t:document.documentElement;e&&this.host.parentElement!==e&&e.append(this.host),this.place()}place(t=this.drag?.point??this.settings.position??void 0){let e=window.visualViewport,n={x:e?.offsetLeft??0,y:e?.offsetTop??0,width:e?.width??window.innerWidth,height:e?.height??window.innerHeight},{panel:o}=this.ui;o.style.maxWidth=`${Math.max(0,n.width)}px`,o.style.maxHeight=`${Math.max(0,n.height)}px`;let{width:i,height:a}=o.getBoundingClientRect(),s=I(t??{x:n.x+n.width-i-20,y:n.y+(n.height-a)*.54},n,i,a);return o.style.left=`${s.x}px`,o.style.top=`${s.y}px`,s}update(t){this.settings={...this.settings,...t},this.render(),L(t).catch(()=>this.announce("Could not save settings"))}render(){let{panel:t,expanded:e,restore:n}=this.ui,{theme:o,size:i,opacity:a,minimized:s}=this.settings;t.dataset.theme=o,t.dataset.size=i,t.style.setProperty("--glass-opacity",String(a)),t.toggleAttribute("data-minimized",s),e.hidden=s,n.hidden=!s,n.setAttribute("aria-expanded",String(!s)),this.place()}announce(t){let{status:e,restore:n}=this.ui;e.textContent!==t&&(e.hidden=!t,e.textContent=t,n.title=t||"Restore scroll controller",this.place())}async openSettings(){this.pause();try{if((await chrome.runtime.sendMessage({type:"open-settings"}))?.ok)return}catch{}this.announce("Could not open settings. Try reopening the controller.")}bindScroll(t,e){let n={signal:this.lifecycle.signal};t.addEventListener("pointerdown",o=>{if(!(!o.isTrusted||!o.isPrimary||o.button!==0||this.press||this.drag.point)){o.preventDefault();try{t.setPointerCapture(o.pointerId)}catch{return}this.press={pointer:o.pointerId,button:t},t.dataset.pressed="",this.repeat.start(this.settings,i=>{!this.host.isConnected||document.hidden?this.pause():this.engine.step(e,this.settings,i)})}},n),t.addEventListener("pointermove",o=>{if(!o.isTrusted||this.press?.pointer!==o.pointerId)return;let{left:i,right:a,top:s,bottom:l}=t.getBoundingClientRect();((o.buttons&1)===0||o.clientX<i||o.clientX>a||o.clientY<s||o.clientY>l)&&this.stopPress()},n);for(let o of["pointerleave","lostpointercapture"])t.addEventListener(o,i=>{i.isTrusted&&this.press?.pointer===i.pointerId&&this.stopPress()},n);t.addEventListener("click",o=>{o.isTrusted&&o.detail===0&&this.engine.step(e,this.settings,!1)},n)}stopPress(){if(this.repeat.stop(),this.engine.cancel(!0),!this.press)return;let{pointer:t,button:e}=this.press;this.press=null,delete e.dataset.pressed,e.hasPointerCapture(t)&&e.releasePointerCapture(t)}pause(){this.engine.cancel(),this.stopPress(),this.drag.stop(!1)}},H=globalThis;if(!H.mangaScrollControllerRegistered){H.mangaScrollControllerRegistered=!0;let r,t=!1;chrome.runtime.onMessage.addListener((e,n,o)=>{if(!(n.id!==chrome.runtime.id||n.tab||!["status","toggle","show","hide"].includes(e?.command))){if(r&&!r.host.isConnected&&(r.close(),r=void 0),e.command!=="status"){t=!0;let i=e.command==="show"||e.command==="toggle"&&!r;i&&!r&&document.documentElement&&(r=new S),!i&&r&&(r.close(),r=void 0)}o({visible:!!r?.host.isConnected,styled:t})}})}})();
