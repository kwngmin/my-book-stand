// 다른 사이트나 주소창에서 우리 사이트로 새로 들어왔을 때, 기록부가 준비되는 동안 로고를 띄운다.
//
// 띄울지는 첫 HTML 에 담긴 스크립트(SPLASH_SCRIPT)가 첫 그림 전에 정한다. React 를 기다리면 빈 화면이 먼저 보인다.
// 다른 앱이나 탭에서 돌아올 때는 띄우지 않는다. iOS 는 떠나기 전에 찍어 둔 화면을 먼저 보여 주므로, 떠나는 순간 덮어 두어도
// 옛 화면이 보였다가 로고로 바뀐다(iOS 27.2 에서 확인).

/** 떴으면 적어도 이만큼(ms) 보인다. 번쩍이지 않는다 */
export const SPLASH_MIN_MS = 500;
/** 준비가 덜 됐어도 이만큼(ms) 지나면 걷는다. 우리 스크립트가 오지 않아도 갇히지 않는다 */
export const SPLASH_MAX_MS = 2500;
/** 옅어지며 걷히는 시간(ms). splash.module.css 와 같다 */
const LIFT_MS = 240;

/** 로그인하러 떠난 때. 카카오에서 돌아온 것과 새로 들어온 것을 가른다 */
const SIGNING_KEY = "signing-in";
/** 로그인하러 떠난 지 이만큼(ms) 안에 들어온 것은 돌아온 것이다 */
const SIGNING_MS = 10 * 60 * 1000;

/** 첫 화면(/)은 로그인한 사람을 기록부의 문서로 다시 보낸다. 그때 로고가 끊기지 않게 띄운 때를 넘긴다 */
const CARRY_KEY = "splash";

declare global {
  interface Window {
    /** 떠 있는 스플래시를 걷는다. 떠 있지 않으면 없다 */
    endSplash?: () => void;
  }
}

export const isSplashing = () => window.endSplash !== undefined;
/** 준비가 끝났다. 최소 시간을 채우고 걷힌다 */
export const endSplash = () => window.endSplash?.();

/** 로그인 버튼을 눌러 떠난다. 저장소를 막아 둔 브라우저에서는 돌아올 때 로고가 한 번 뜰 뿐이다 */
export const noteSigningIn = () => {
  try {
    sessionStorage.setItem(SIGNING_KEY, String(Date.now()));
  } catch {}
};

/**
 * 새로 들어온 것(navigate)만 고른다. 새로고침은 reload, 뒤로 가기와 사파리가 버렸다가 다시 부른 탭은 back_forward 다.
 * 우리 화면과 로그인 화면(카카오 · Supabase)에서 온 것은 referrer 로 가린다. 로그인은 주소를 여러 번 옮겨 다녀 referrer 가 비기도
 * 하므로 떠날 때 적어 둔 것도 본다. 기록부의 커버플로우로 갈 때만이고, 내 서재나 목록으로 곧장 가면 띄우지 않는다.
 * 누르거나 글쇠를 치면 곧바로 걷힌다. 떠 있는 채로 떠나면 바로 지워 돌아왔을 때 남아 있지 않게 한다
 */
export const SPLASH_SCRIPT = `(function(){try{
var w=window,d=document,h=d.documentElement,s=0,c=0;
try{s=+sessionStorage.getItem("${SIGNING_KEY}");sessionStorage.removeItem("${SIGNING_KEY}");c=+sessionStorage.getItem("${CARRY_KEY}");sessionStorage.removeItem("${CARRY_KEY}")}catch(e){}
var n=performance.getEntriesByType("navigation")[0],p=location.pathname,v=new URLSearchParams(location.search).get("view"),r=d.referrer?new URL(d.referrer):null;
if(!n||n.type!=="navigate"||d.visibilityState!=="visible"||(p!=="/"&&p.indexOf("/s/")!==0)||(v&&v!=="flow"))return;
var own=r&&r.origin===location.origin,b=Date.now();
if(own&&b-c<${SPLASH_MAX_MS})b=c;
else if(own||b-s<${SIGNING_MS}||(r&&/^(accounts|kauth)\\.kakao\\.com$|\\.supabase\\.co$/.test(r.hostname)))return;
var a=new AbortController(),o={signal:a.signal,capture:true,passive:true};
function drop(){a.abort();clearTimeout(m);delete w.endSplash;h.removeAttribute("data-splash")}
function lift(){if(h.dataset.splash!=="on")return;delete w.endSplash;h.dataset.splash="off";clearTimeout(m);m=setTimeout(drop,${LIFT_MS + 60})}
var m=setTimeout(lift,b+${SPLASH_MAX_MS}-Date.now());
w.endSplash=function(){delete w.endSplash;clearTimeout(m);m=setTimeout(lift,Math.max(0,b+${SPLASH_MIN_MS}-Date.now()))};
h.dataset.splash="on";
addEventListener("pointerdown",lift,o);addEventListener("keydown",lift,o);addEventListener("pagehide",function(){if(p==="/"&&w.endSplash)try{sessionStorage.setItem("${CARRY_KEY}",b)}catch(e){}drop()},o);
d.addEventListener("visibilitychange",function(){if(d.visibilityState==="hidden")drop()},o);
}catch(e){}})()`;
