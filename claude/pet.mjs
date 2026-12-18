import {homedir} from 'node:os'
import {join} from 'node:path'
export const dir=join(homedir(),'.chatchew-cloud-claude')
export const file=join(dir,'client.sqlite')
