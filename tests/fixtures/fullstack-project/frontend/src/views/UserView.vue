<template>
  <section>User view</section>
</template>

<script setup>
import { onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { fetchUser } from '../services/apiClient';

const route = useRoute();

onMounted(() => {
  fetchUser(route.params.id);
});
</script>
