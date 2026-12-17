import { createApp } from 'vue';
import App from './App.vue';
import router from './router/index.js';
import { installAudioUnlock } from './lib/music.js';
import './styles/base.css';

installAudioUnlock();
createApp(App).use(router).mount('#app');
