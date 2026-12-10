import { admin, allowed, editing, isoDate, kinds, page, pageName } from './views/shared.js';
import { login, shell } from './views/shell.js';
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

export { kinds, admin, allowed, pageName, shell, login, page, recordList, recordDetail, views, isoDate, editing };
