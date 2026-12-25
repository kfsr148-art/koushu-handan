// 枠 659：控えの頁（家の網・http）の「写す」釦。
//   http では navigator.clipboard が無い（WebKit は安全な所だけ）。押した手の中で写す：
//   ・clipboard と isSecureContext が有れば writeText（成功で「写した」・断られたら字を選んで「長押しでコピー」）
//   ・無ければ readonly の入力欄を focus → setSelectionRange(0, 長さ) → execCommand('copy')。戻り値 true の時だけ「写した」、
//     false か例外なら字を選んだまま「長押しでコピー」。await の後に execCommand は呼ばない（押した手の外になるため）。
//   字はいつも入力欄に見せておく。試しの読み口として釦の data-cp-way（clipboard / exec / fail）と data-cp-exec を置く（window には何も生やさない）。
'use strict';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const safeName = n => String(n).replace(/[^A-Za-z0-9_-]/g, '_');

// 字 v と一意の名 name から「字の見える readonly の入力欄＋写す釦＋一言」の HTML を返す
function html(v, name) {
  const id = 'cp-' + safeName(name);
  return '<div class="cp-row" style="display:flex;gap:8px;align-items:center;margin:4px 0">'
    + '<input id="' + id + '" class="cp-text" type="text" readonly value="' + esc(v) + '" style="flex:1;min-width:0;font:16px monospace;padding:10px;min-height:44px;box-sizing:border-box" onfocus="this.setSelectionRange(0,this.value.length)">'
    + '<button type="button" id="' + id + '-btn" data-cp="' + id + '" style="font-size:18px;padding:12px;min-height:44px;min-width:44px" onclick="cpGo(this)">写す</button>'
    + '</div><p id="' + id + '-msg" class="cp-msg" aria-live="polite" style="margin:2px 0 8px;min-height:1em"></p>';
}

// 頁に一度だけ置く script
function script() {
  return '<script>'
    + 'function cpGo(b){'
    + 'var t=document.getElementById(b.getAttribute("data-cp"));if(!t)return;'
    + 'var m=document.getElementById(b.getAttribute("data-cp")+"-msg");'
    + 'var say=function(s){if(m)m.textContent=s};'
    + 'var pick=function(){try{t.focus();t.setSelectionRange(0,t.value.length)}catch(e){}};'
    + 'var ok=function(w){b.setAttribute("data-cp-way",w);b.textContent="写した";say("写した。本体の欄に貼ってください")};'
    + 'var ng=function(){b.setAttribute("data-cp-way","fail");pick();b.textContent="長押しでコピー";say("写せなかった。選んである字を長押しして「コピー」を押してください")};'
    + 'if(navigator.clipboard&&navigator.clipboard.writeText&&window.isSecureContext){'
    + 'try{navigator.clipboard.writeText(t.value).then(function(){ok("clipboard")},ng)}catch(e){ng()}return}'
    + 'var r=false;pick();try{r=document.execCommand("copy")===true}catch(e){r=false}'
    + 'b.setAttribute("data-cp-exec",String(r));'
    + 'if(r)ok("exec");else ng()}'
    + '</script>';
}

module.exports = { html, script, esc };
