<template>
  <div class="tags">
    <SiteLink v-for="tool in tools" :key="tool" :to="{ page: 'tool', tool }">{{ tool }}</SiteLink>
  </div>
</template>

<script setup lang="ts">
import SiteLink from '../SiteLink.vue';

defineProps<{ tools: string[] }>();
</script>
