// dora-reader.js -- 本体のドラ読みが「読めない」とした時だけ、映した絵のドラの見本も足して読み直す一片（枠 四百二十の問い y1128-2141・本人のヨシ）
//   ＊本体は変えない。判定の窓の中で window.ssReadDora を包むだけ。合格の線（SS_DORA_FAR・SS_DORA_MARGIN）は本体の値のまま。
module.exports = `window.__wrapDora = function(doraTpl){
  var orig = window.ssReadDora; if (!orig || orig.__wrapped) return !!orig;
  var base = function(k){ return (k && k.length === 3) ? k.slice(0, 2) : k; };
  var wrapped = function(img){
    var r = orig(img); if (r) return r;
    try {
      var keys = Object.keys(doraTpl); if (!keys.length) return null;
      var tpl = window.ssTplLoad(), hk = Object.keys(tpl);
      var f = window.ssDoraFace(img); if (!f) return null;
      var feat = window.ssFeatShape(window.ssNormFeat(window.ssTileFeature(f.canvas, f.rect)));
      var best = {};
      [window.ssMatchTile(feat, window.ssNormTpl(tpl, hk), hk).rank, window.ssMatchTile(feat, window.ssNormTpl(doraTpl, keys), keys).rank].forEach(function(rank){
        rank.forEach(function(x){ var c = base(x.key); if (best[c] === undefined || x.dist < best[c]) best[c] = x.dist; });
      });
      var all = Object.keys(best).sort(function(a, b){ return best[a] - best[b]; });
      var code = all[0], d0 = Math.sqrt(best[code]), d1 = all.length > 1 ? Math.sqrt(best[all[1]]) : Infinity;
      window._ssLastDora = { code: code, d0: Math.round(d0 * 10) / 10, d1: Math.round(d1 * 10) / 10, by: '映した見本' };
      if (d0 > window.SS_DORA_FAR || d1 < d0 * window.SS_DORA_MARGIN) return null;
      return window.SS_DORA_CODES.indexOf(code) < 0 ? null : code;
    } catch (e) { return null; }
  };
  wrapped.__wrapped = true; window.ssReadDora = wrapped; return true;
};`;
