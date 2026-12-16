import { reactive } from 'vue';

export const toastState = reactive({ text: '', show: false });

let timer = 0;

export function showToast(text, duration = 2200) {
  toastState.text = text;
  toastState.show = true;
  clearTimeout(timer);
  timer = setTimeout(() => {
    toastState.show = false;
  }, duration);
}
