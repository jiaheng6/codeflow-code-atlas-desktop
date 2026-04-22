import { createRouter, createWebHistory } from 'vue-router';
import UserView from '../views/UserView.vue';
import ReportView from '../views/ReportView.vue';

export const routes = [
  {
    path: '/users/:id',
    name: 'user-detail',
    component: UserView
  },
  {
    path: '/reports/:id',
    name: 'report-detail',
    component: ReportView
  }
];

export const router = createRouter({
  history: createWebHistory(),
  routes
});
