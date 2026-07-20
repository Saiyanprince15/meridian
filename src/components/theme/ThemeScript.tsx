/**
 * Applies the saved theme and reading scale before first paint, inline in
 * <head>, so there is no flash of the wrong theme. Reads localStorage only
 * (no cookies) — this is what keeps every page statically cacheable while
 * still honoring a per-reader preference. Kept dependency-free and tiny.
 */
const script = `(function(){try{
var t=localStorage.getItem('meridian-theme')||'newspaper';
var m=window.matchMedia('(prefers-color-scheme: dark)').matches;
var resolved=t==='system'?(m?'dark':'light'):t;
document.documentElement.dataset.theme=resolved;
var f=localStorage.getItem('meridian-font-scale');
if(f){document.documentElement.style.setProperty('--reading-scale',f);}
}catch(e){document.documentElement.dataset.theme='newspaper';}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
