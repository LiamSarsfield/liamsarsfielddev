<template>
  <h1>{{ unknown.title }}</h1>
  <p>{{ unknown.about(typed) }}</p>
  <div class="tags">
    <SiteLink :to="{ page: 'help' }">{{ unknown.help }}</SiteLink>
  </div>
</template>

<script setup lang="ts">
import { unknown } from '../../content';
import SiteLink from '../SiteLink.vue';

defineProps<{ typed: string }>();
</script>
