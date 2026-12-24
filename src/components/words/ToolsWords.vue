<template>
  <h1>{{ tools.title }}</h1>
  <p>{{ tools.words }}</p>
  <ul class="rows">
    <li v-for="tool in chartTools" :key="tool">
      <SiteLink :to="{ page: 'tool', tool }"
        >{{ tool
        }}<span class="dots" aria-hidden="true"
          ><i v-for="job in jobs" :key="job.slug" :class="{ on: usedAt(job, tool) }"></i></span
        ><span class="unseen">, {{ stopsWith(tool) }}</span></SiteLink
      >
    </li>
  </ul>
  <ToolTags :tools="rest" />
</template>

<script setup lang="ts">
import { chartTools, jobs, tools } from '../../content';
import { allTools, usedAt } from '../../site/lookup';
import SiteLink from '../SiteLink.vue';
import ToolTags from './ToolTags.vue';

const rest = allTools.filter((tool) => !chartTools.includes(tool));

const stopsWith = (tool: string) =>
  jobs
    .filter((job) => usedAt(job, tool))
    .map((job) => job.name)
    .join(', ');
</script>
