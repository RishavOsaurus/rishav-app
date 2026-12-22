import type { Href } from 'expo-router';

/*
 * Links to a person's page. As for habits and goals, the generated route
 * types list `person/[id]/index` only as a fixed path, so the dynamic form is
 * cast here, in one place; the screen tests check these links really open.
 */
export const personHref = (id: string) =>
  ({ pathname: '/person/[id]', params: { id } }) as unknown as Href;
export const personEditHref = (id: string) =>
  ({ pathname: '/person/[id]/edit', params: { id } }) as unknown as Href;
/** Add a date to a person, or edit one when `dateId` is given. */
export const personDateHref = (id: string, dateId?: string) =>
  ({
    pathname: '/person/[id]/date',
    params: dateId ? { id, dateId } : { id },
  }) as unknown as Href;
