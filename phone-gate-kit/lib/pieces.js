// pieces.js -- 判定の窓（ヘッドレスのブラウザ）の中に置く小さな一片。
//   __silenceWav(秒)：24kHz・mono・16bit の無音の WAV を作る（失敗の音「ブッ三回」の台に使う）。
module.exports = {
  SILENCE: `window.__silenceWav = function(sec){ var n = Math.round(24000 * sec), b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = function(o, s){ for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }; w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 24000, true); v.setUint32(28, 48000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true); return b; };`,
};
