import type { Href } from 'expo-router';

/*
 * Links to a habit's page. The generated route types list `habit/[id]/index`
 * only as a fixed path (an Expo Router typing gap for folder index routes),
 * so the dynamic form is cast here, in one place. The screen tests check that
 * these links really open the page.
 */
export const habitHref = (id: string) =>
  ({ pathname: '/habit/[id]', params: { id } }) as unknown as Href;
export const habitEditHref = (id: string) =>
  ({ pathname: '/habit/[id]/edit', params: { id } }) as unknown as Href;
export const goalHref = (id: string) =>
  ({ pathname: '/goal/[id]', params: { id } }) as unknown as Href;
export const goalEditHref = (id: string) =>
  ({ pathname: '/goal/[id]/edit', params: { id } }) as unknown as Href;
export const resolutionHref = (id: string) =>
  ({ pathname: '/resolution/[id]', params: { id } }) as unknown as Href;
export const resolutionEditHref = (id: string) =>
  ({ pathname: '/resolution/[id]/edit', params: { id } }) as unknown as Href;
export const newResolutionHref = (year: number) =>
  ({ pathname: '/resolution/new', params: { year: String(year) } }) as unknown as Href;
