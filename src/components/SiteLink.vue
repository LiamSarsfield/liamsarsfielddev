<template>
  <a :href="site.hrefOf(to)" :data-key="pathOf(to)" @click="site.follow($event, to)"><slot /></a>
</template>

<script setup lang="ts">
import { pathOf, type Route } from '../site/routes';
import { useSite } from '../site/site';

defineProps<{ to: Route }>();

const site = useSite();
</script>
