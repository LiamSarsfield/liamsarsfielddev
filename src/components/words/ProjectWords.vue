<template>
  <h1>{{ projects.title }}</h1>
  <p>{{ projects.about }}</p>
  <LinkRows :links="projectLinks" />
</template>

<script setup lang="ts">
import { projects } from '../../content';
import { projectLinks } from '../../site/lookup';
import LinkRows from './LinkRows.vue';
</script>
