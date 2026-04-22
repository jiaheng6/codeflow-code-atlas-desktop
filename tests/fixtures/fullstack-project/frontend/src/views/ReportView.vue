<template>
  <section>Report view</section>
</template>

<script setup>
import { onMounted } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();

onMounted(() => {
  fetch(`/api/reports/${route.params.id}`);
});
</script>
