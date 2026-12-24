<template>
  <h1>{{ flight.title }}</h1>
  <p>{{ state.still ? flight.still : flight.about }}</p>
  <div class="tags">
    <SiteLink :to="{ page: 'job', job: latestJob.slug }">{{
      flight.open(latestJob.name)
    }}</SiteLink>
  </div>
</template>

<script setup lang="ts">
import { flight } from '../../content';
import { latestJob } from '../../site/lookup';
import { useSite } from '../../site/site';
import SiteLink from '../SiteLink.vue';

const { state } = useSite();
</script>
