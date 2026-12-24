<template>
  <h1>{{ job ? job.name : ship.title }}</h1>
  <p v-if="job">{{ ship.jobAbout }} {{ years(job) }}</p>
  <p v-else>{{ ship.about }}</p>
  <template v-for="layer in layersOf(job)" :key="layer.name">
    <h2>{{ layer.name }}</h2>
    <p>{{ layer.about }}</p>
    <ToolTags v-if="layer.tools.length" :tools="layer.tools" />
  </template>
  <button type="button" class="row needs-ship" @click="act('trace')">{{ traceWords }}</button>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { help, ship } from '../../content';
import { jobBy, layersOf, years } from '../../site/lookup';
import { useSite } from '../../site/site';
import ToolTags from './ToolTags.vue';

const props = defineProps<{ slug?: string }>();

const { act } = useSite();
const job = computed(() => (props.slug ? jobBy(props.slug) : undefined));
const traceWords = help.rows.find(([word]) => word === 'trace')?.[1];
</script>
