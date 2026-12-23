<template>
  <h1>{{ next.title }}</h1>
  <p>{{ next.question }}</p>
  <LinkRows :links="links" />
  <ul class="rows">
    <li>
      <SiteLink :to="{ page: 'match' }"
        >{{ match.title }}<small>{{ next.match }}</small></SiteLink
      >
    </li>
    <li>
      <SiteLink :to="{ page: 'plain' }"
        >{{ ui.plain }}<small>{{ next.plain }}</small></SiteLink
      >
    </li>
  </ul>
</template>

<script setup lang="ts">
import { links, match, next, ui } from '../../content';
import SiteLink from '../SiteLink.vue';
import LinkRows from './LinkRows.vue';
</script>
