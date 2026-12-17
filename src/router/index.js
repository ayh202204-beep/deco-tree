import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('../views/HomeView.vue'),
      meta: { title: '圣诞树留言箱' },
    },
    {
      path: '/t/:code(\\d{6})',
      name: 'tree',
      component: () => import('../views/TreeView.vue'),
      meta: { title: '来给我的圣诞树挂个祝福吧' },
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior() {
    return { top: 0 };
  },
});

router.afterEach((to) => {
  document.title = to.meta?.title || '圣诞树留言箱';
});

export default router;
