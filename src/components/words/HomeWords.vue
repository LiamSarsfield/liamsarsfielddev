<template>
  <h1>{{ site.name }}</h1>
  <p>
    {{ home.intro }} {{ home.lead[0]
    }}<SiteLink class="inline" :to="{ page: 'work', job: leadJob, work: leadWork }">{{
      home.lead[1]
    }}</SiteLink
    >{{ home.lead[2] }}
  </p>
  <p>{{ home.follow }}</p>
  <div class="tags">
    <SiteLink
      v-for="item in subjects"
      :key="item.slug"
      :to="item === subject ? { page: 'home' } : { page: 'follow', subject: item.slug }"
      :class="{ on: item === subject }"
      :aria-current="item === subject ? 'page' : undefined"
      >{{ item.name }}</SiteLink
    >
  </div>
  <WorkList v-if="subject" :work="subject.work" show-job />
  <ul v-else class="rows">
    <li v-for="job in [...jobs].reverse()" :key="job.slug">
      <SiteLink :to="{ page: 'job', job: job.slug }"
        >{{ job.name }}<small>{{ job.role }}, {{ years(job) }}</small></SiteLink
      >
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { home, jobs, site, subjects } from '../../content';
import { years } from '../../site/lookup';
import { useSite } from '../../site/site';
import SiteLink from '../SiteLink.vue';
import WorkList from './WorkList.vue';

const { state } = useSite();
const [leadJob, leadWork] = home.leadWork;
const subject = computed(() => {
  const { route } = state;
  return route.page === 'follow' ? subjects.find((item) => item.slug === route.subject) : undefined;
});
</script>
