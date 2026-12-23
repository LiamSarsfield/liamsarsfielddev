<template>
  <a :href="href" :data-key="link.href" :target="isFile ? undefined : '_blank'" rel="noopener">
    <slot>{{ link.name }}</slot><span v-if="!isFile" class="unseen"> ({{ ui.newTab }})</span>
  </a>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ui } from '../content';
import { fileHref } from '../site/lookup';
import { useSite } from '../site/site';

const { link } = defineProps<{ link: { name: string; href: string } }>();

const { base } = useSite();
const isFile = computed(() => link.href.startsWith('/'));
const href = computed(() => fileHref(link.href, base));
</script>
