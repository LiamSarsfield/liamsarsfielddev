<template>
  <ul class="rows">
    <li v-for="link in links" :key="link.href">
      <OutsideLink :link="link"
        >{{ link.name }}<small>{{ link.about }}</small></OutsideLink
      >
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { Link } from '../../content';
import OutsideLink from '../OutsideLink.vue';

defineProps<{ links: Link[] }>();
</script>
