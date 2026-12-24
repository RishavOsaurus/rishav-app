import type { Migration } from '../migrate';

import { createSyncOutbox } from './0001-create-sync-outbox';
import { createPlanTables } from './0002-create-plan-tables';
import { createGrowthTables } from './0003-create-growth-tables';
import { createPeopleTables } from './0004-create-people-tables';
import { addCalendarColumns } from './0005-add-calendar-columns';
import { addAlertStyle } from './0006-add-alert-style';
import { createMoneyTables } from './0007-create-money-tables';
import { createDocumentTables } from './0008-create-document-tables';
import { createMoneyPlanningTables } from './0009-create-money-planning-tables';
import { createVaultTables } from './0010-create-vault-tables';

/**
 * Every local schema migration, in order. Add new ones at the end with the
 * next version number. Never edit or remove one that has shipped.
 */
export const migrations: readonly Migration[] = [
  createSyncOutbox,
  createPlanTables,
  createGrowthTables,
  createPeopleTables,
  addCalendarColumns,
  addAlertStyle,
  createMoneyTables,
  createDocumentTables,
  createMoneyPlanningTables,
  createVaultTables,
];
