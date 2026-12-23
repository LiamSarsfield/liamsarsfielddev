<template>
  <nav class="site-nav" :aria-label="ui.nav">
    <SiteLink
      v-for="page in pages"
      :key="page"
      :to="{ page }"
      :aria-current="state.route.page === page ? 'page' : undefined"
      >{{ ui[page] }}</SiteLink
    >
    <button type="button" class="needs-ship on-touch" @click="$emit('type')">{{ ui.type }}</button>
    <button v-if="canFill" type="button" class="needs-ship on-desk" @click="$emit('fill')">
      {{ ui.fullScreen }}
    </button>
  </nav>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ui } from '../content';
import { useSite } from '../site/site';
import SiteLink from './SiteLink.vue';

defineEmits<{ type: []; fill: [] }>();

const pages = ['home', 'tools', 'projects', 'info', 'links', 'help', 'plain'] as const;
const { state } = useSite();
const canFill = ref(false);

onMounted(() => {
  canFill.value = document.fullscreenEnabled;
});
</script>
