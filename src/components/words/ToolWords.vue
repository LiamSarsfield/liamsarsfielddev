<template>
  <h1>{{ tool }}</h1>
  <p>{{ used.length ? tools.used(used.length, jobs.length) : tools.sideOnly }}</p>
  <ul class="rows">
    <li v-for="job in used" :key="job.slug">
      <SiteLink :to="{ page: 'job', job: job.slug }"
        >{{ job.name }}<small>{{ job.role }}, {{ years(job) }}</small></SiteLink
      >
    </li>
  </ul>
  <p v-if="sides.length">{{ tools.side }} {{ sides.map((side) => side.name).join(', ') }}</p>
  <div class="tags">
    <SiteLink :to="{ page: 'tools' }">‹ {{ tools.all }}</SiteLink>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { jobs, sideProjects, tools } from '../../content';
import { usedAt, years } from '../../site/lookup';
import SiteLink from '../SiteLink.vue';

const { tool } = defineProps<{ tool: string }>();

const used = computed(() => jobs.filter((job) => usedAt(job, tool)).reverse());
const sides = computed(() => sideProjects.filter((side) => side.tools.includes(tool)));
</script>
