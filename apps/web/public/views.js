import { actablePartners, actingPage, admin, allowed, can, isoDate, kinds, page, pageName } from './views/shared.js';
import { confirmEmail, debugFloat, login, shell } from './views/shell.js';
import { recordDetail, recordList } from './views/records.js';
import { overview } from './views/overview.js';
import { catalog } from './views/catalog.js';
import { inventory } from './views/inventory.js';
import { people } from './views/people.js';
import { files } from './views/files.js';
import { settlement } from './views/settlement.js';
import { audit } from './views/audit.js';
import { database } from './views/database.js';
import { settings } from './views/settings.js';

const views = { overview, catalog, inventory, people, files, settlement, audit, database, settings };

export { kinds, actablePartners, actingPage, admin, allowed, can, pageName, shell, login, confirmEmail, debugFloat, page, recordList, recordDetail, views, isoDate };
