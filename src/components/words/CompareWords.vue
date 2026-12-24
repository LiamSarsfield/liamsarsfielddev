<template>
  <h1>{{ ui.span(from.name, to.name) }}</h1>
  <p>{{ compare.about }}</p>
  <div v-for="side in ['from', 'to'] as const" :key="side" class="tags">
    <span class="tags-name">{{ compare[side] }}</span>
    <SiteLink
      v-for="job in jobs"
      :key="job.slug"
      :to="{ page: 'compare', ...pairWith({ from: fromSlug, to: toSlug }, side, job.slug) }"
      :data-key="`${side}:${job.slug}`"
      :class="{ on: job.slug === (side === 'from' ? fromSlug : toSlug) }"
      :aria-current="job.slug === (side === 'from' ? fromSlug : toSlug) ? 'true' : undefined"
      >{{ job.name }}</SiteLink
    >
  </div>
  <template v-for="row in differences(from, to)" :key="row.name">
    <h2>{{ row.name }}</h2>
    <ToolTags v-if="row.tools.length" :tools="row.tools" />
    <p v-else>{{ compare.none }}</p>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { compare, jobs, ui } from '../../content';
import { differences, jobBy, pairWith } from '../../site/lookup';
import SiteLink from '../SiteLink.vue';
import ToolTags from './ToolTags.vue';

const props = defineProps<{ fromSlug: string; toSlug: string }>();

const from = computed(() => jobBy(props.fromSlug)!);
const to = computed(() => jobBy(props.toSlug)!);
</script>
