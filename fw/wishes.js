// 烟花文字的星点坐标：用老版 nu 字体栈（Long Cang 手写楷体）在离屏 canvas
// 上写字后采样，编码方式与原版 wishes.js 相同：atob 后每 2 字节为一对 x/y，
// 取值 /255-0.5。字体未加载完成前先用楷体回退，加载完成后自动重采样。
const NU_FONT_STACK = '"Long Cang","STKaiti","Kaiti SC","KaiTi","Songti SC","Noto Serif SC",Georgia,serif';
const nuFont = (size) => '400 ' + size + 'px ' + NU_FONT_STACK;
const decodeStars = (list) => list.map((encoded) => {
  const bytes = atob(encoded);
  return Array.from({ length: bytes.length / 2 }, (_, i) => [
    bytes.charCodeAt(i * 2) / 255 - 0.5,
    bytes.charCodeAt(i * 2 + 1) / 255 - 0.5,
    false,
  ]);
});
// 采样步长：老版同款 sqrt(w*h/target) 网格，target 越大星点越密。
function sampleGlyph(text, target = 16000) {
  const size = 220;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.font = nuFont(size);
  const width = Math.ceil(ctx.measureText(text).width) + 24;
  const height = Math.ceil(size * 1.5);
  canvas.width = width;
  canvas.height = height;
  ctx.font = nuFont(size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(text, width / 2, height / 2);
  const data = ctx.getImageData(0, 0, width, height).data;
  const step = Math.max(1, Math.sqrt((width * height) / target));
  const points = [];
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const xi = Math.floor(x), yi = Math.floor(y);
      if (data[(yi * width + xi) * 4 + 3] > 120) {
        points.push([
          (x - width / 2) / size + (Math.random() - 0.5) * (step / size),
          (y - height / 2) / size + (Math.random() - 0.5) * (step / size),
          false,
        ]);
      }
    }
  }
  return points;
}
let wishStars = ['圣', '诞', '快', '乐'].map((ch) => sampleGlyph(ch));
let nameStars = ['谢', '彬', '彬'].map((ch) => sampleGlyph(ch));
let digitsNu = null;
function ensureNuGlyphs() {
  if (digitsNu) return;
  digitsNu = [3, 2, 1].map((n) => sampleGlyph(String(n), 3200));
  wishStars = ['圣', '诞', '快', '乐'].map((ch) => sampleGlyph(ch));
  nameStars = ['谢', '彬', '彬'].map((ch) => sampleGlyph(ch));
}
// Long Cang 网络字体就绪后用真正的老版手写体重采样（离线时保持楷体回退）。
if (document.fonts && document.fonts.load) {
  Promise.all([
    document.fonts.load(nuFont(220), '圣诞快乐谢彬彬321'),
    document.fonts.ready,
  ]).then(() => {
    try {
      if (document.fonts.check(nuFont(220), '圣')) {
        digitsNu = null;
        ensureNuGlyphs();
      }
    } catch (e) {}
  }).catch(() => {});
}