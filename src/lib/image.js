// 手机相册大图前端压缩：把 6~20MB 原图等比压到长边 <= 1600px、~250KB，
// 既避免触发后端 5MB 拦截报错，也让弱网 / Cloudflare Tunnel 下秒传。
// GIF 动图保持原文件不重编码，以免丢失动画帧。

const MAX_SIDE = 1600;
const SKIP_BYTES = 420 * 1024;
const HARD_MAX_BYTES = 5 * 1024 * 1024;

function loadImgElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

export async function compressImageFile(file) {
  if (!file || typeof document === 'undefined') return file;
  if (file.type === 'image/gif') return file;
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('原图超过 25MB，请换一张图片');
  }

  let source = null;
  let width = 0;
  let height = 0;
  try {
    if (typeof createImageBitmap === 'function') {
      source = await createImageBitmap(file);
      width = source.width;
      height = source.height;
    } else {
      source = await loadImgElement(file);
      width = source.naturalWidth || source.width;
      height = source.naturalHeight || source.height;
    }
  } catch {
    // 浏览器无法解码（如不支持的格式）则交回上层做类型/体积校验
    return file;
  }

  const longest = Math.max(width, height);
  // JPEG 即使体积小也要走一次 Canvas 重绘，剥离相机 EXIF（GPS 经纬度、拍摄设备等隐私信息）；
  // 仅对小尺寸 PNG/WebP 跳过重编码。
  const isJpeg = file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name || '');
  if (!isJpeg && longest <= MAX_SIDE && file.size <= SKIP_BYTES && ['image/png', 'image/webp'].includes(file.type)) {
    source.close?.();
    return file;
  }

  const scale = longest > MAX_SIDE ? MAX_SIDE / longest : 1;
  const outW = Math.max(1, Math.round(width * scale));
  const outH = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0, outW, outH);
  source.close?.();

  // 透明 PNG 优先压为 WebP（iOS 14+ / 安卓微信均支持且体积远小于 PNG），不支持则退回 JPEG
  const keepAlpha = file.type === 'image/png' || file.type === 'image/webp';
  const targetType = keepAlpha ? 'image/webp' : 'image/jpeg';
  let blob = await canvasToBlob(canvas, targetType, 0.85);
  if (!blob || (keepAlpha && blob.type !== 'image/webp')) {
    blob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
  }
  if (blob && blob.size > HARD_MAX_BYTES * 0.9) {
    blob = (await canvasToBlob(canvas, 'image/jpeg', 0.72)) || blob;
  }

  canvas.width = 0;
  canvas.height = 0;

  // 若是 JPEG，即使压缩后体积略增（<=5MB）也返回重绘结果以确保 EXIF 已被彻底清除
  if (!blob || (!isJpeg && blob.size >= file.size && file.size <= HARD_MAX_BYTES)) {
    return file;
  }
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const base = (file.name || 'photo').replace(/\.[^.]+$/, '') || 'photo';
  return new File([blob], `${base}.${ext}`, { type: blob.type, lastModified: Date.now() });
}
