<template>
  <h1>{{ ui.span(from.name, to.name) }}</h1>
  <p>{{ compare.about }}</p>
  <template v-for="row in differences(from, to)" :key="row.name">
    <h2>{{ row.name }}</h2>
    <ToolTags v-if="row.tools.length" :tools="row.tools" />
    <p v-else>{{ compare.none }}</p>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { compare, ui } from '../../content';
import { differences, jobBy } from '../../site/lookup';
import ToolTags from './ToolTags.vue';

const props = defineProps<{ fromSlug: string; toSlug: string }>();

const from = computed(() => jobBy(props.fromSlug)!);
const to = computed(() => jobBy(props.toSlug)!);
</script>
