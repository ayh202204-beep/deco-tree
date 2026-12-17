// SQLite CURRENT_TIMESTAMP 是 "YYYY-MM-DD HH:MM:SS"（UTC），统一转成 Date
export function parseServerTime(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) {
    return new Date(s.replace(' ', 'T') + 'Z');
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateTime(value) {
  const d = parseServerTime(value);
  if (!d) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatCountdown(ms) {
  if (ms <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, text: '时间到啦', clock: '00:00:00' };
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  const hms = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  const clock = days > 0 ? `${days} 天 ${hms}` : hms;
  let text;
  if (days > 0) text = `${days} 天 ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  else if (hours > 0) text = `${hours} 小时 ${minutes} 分 ${seconds} 秒`;
  else if (minutes > 0) text = `${minutes} 分 ${seconds} 秒`;
  else text = `${seconds} 秒`;
  return { days, hours, minutes, seconds, text, clock };
}

export function unlockLabel(iso) {
  const d = parseServerTime(iso);
  if (!d) return '平安夜 20:00 一起拆开';
  // 服务端下发的是 UTC ISO，这里按本地时间显示月日
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())} 一起拆开`;
}
