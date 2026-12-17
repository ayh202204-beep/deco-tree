// 海报 / 报告 / 单张贺卡共用的截图工具。
// iOS WebKit 下 html2canvas 的两个坑：
// 1) <img src="*.svg">（尤其带 filter、无显式宽高）经常画成空白 → 先自己栅格化成 PNG；
// 2) backdrop-filter 完全不支持 → 导出节点里一律用高不透明度底色，不依赖毛玻璃。

const rasterCache = new Map();

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** 把 SVG 按明确宽高画到 canvas，返回 PNG dataURL（失败时回退原地址） */
export async function rasterizeSvg(url, width, height) {
  if (!url || !/\.svg(\?|$)/.test(url)) return url;
  const key = `${url}@${width}x${height}`;
  if (rasterCache.has(key)) return rasterCache.get(key);
  try {
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);
    const out = canvas.toDataURL('image/png');
    rasterCache.set(key, out);
    return out;
  } catch {
    return url;
  }
}

function waitImage(img) {
  return new Promise((resolve) => {
    if (img.complete && img.naturalWidth) return resolve();
    const done = () => resolve();
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
    setTimeout(done, 4000);
  });
}

/** 等节点里所有图片加载 + 解码、字体就绪 */
export async function waitNodeReady(node) {
  if (!node) return;
  const imgs = Array.from(node.querySelectorAll('img'));
  await Promise.all(imgs.map(waitImage));
  await Promise.all(imgs.map((img) => (img.decode ? img.decode().catch(() => {}) : null)));
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      /* 忽略 */
    }
  }
}

/** 截图：返回 dataURL。自动限制总像素面积 <= 14M，防止长图在 iOS WebKit 超出 16.77M 画布上限变空白 */
export async function captureNode(node, { width, height, background = '#0b1220', type = 'image/jpeg', quality = 0.9 } = {}) {
  await waitNodeReady(node);
  const { default: html2canvas } = await import('html2canvas');
  const MAX_CANVAS_AREA = 14_000_000;
  const areaCapScale = Math.sqrt(MAX_CANVAS_AREA / Math.max(1, width * height));
  const desiredScale = Math.min(2, Math.max(1.25, window.devicePixelRatio || 1));
  const scale = Math.max(0.75, Math.min(desiredScale, areaCapScale));
  const canvas = await html2canvas(node, {
    width,
    height,
    windowWidth: width,
    scale,
    backgroundColor: background,
    useCORS: true,
    logging: false,
    imageTimeout: 6000,
  });
  const url = canvas.toDataURL(type, quality);
  // 立即释放 canvas 位图，低端安卓上连续生成几张不至于 OOM
  canvas.width = 0;
  canvas.height = 0;
  return url;
}

/** 触发浏览器直接下载 dataURL 图片（微信内置浏览器拦截 download 属性时回退轻提示长按） */
export function downloadDataUrl(dataUrl, filename = 'deco-tree.jpg') {
  if (!dataUrl) return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/MicroMessenger/i.test(ua)) {
    return false;
  }
  try {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  }
}

/** 预热 html2canvas 与二维码模块（首屏渲染完的空闲时段调用） */
export function preloadCapture() {
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
  idle(() => {
    import('html2canvas').catch(() => {});
    import('qrcode').catch(() => {});
  });
}
