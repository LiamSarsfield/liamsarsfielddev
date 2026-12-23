<template>
  <h1>{{ projects.title }}</h1>
  <p>{{ projects.about }}</p>
  <LinkRows :links="sideProjects" />
</template>

<script setup lang="ts">
import { projects, sideProjects } from '../../content';
import LinkRows from './LinkRows.vue';
</script>
