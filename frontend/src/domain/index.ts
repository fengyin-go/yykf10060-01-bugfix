import * as site from './site'
import * as route from './route'
import * as specimen from './specimen'
import * as photo from './photo'
import * as habitat from './habitat'
import * as altitude from './altitude'
import * as sample from './sample'
import * as note from './note'
import * as tag from './tag'
import * as sketch from './sketch'
import * as team from './team'
import * as gear from './gear'
import * as supply from './supply'
import * as draft from './draft'
import * as review from './review'
import * as bundle from './bundle'
import * as exportlog from './exportlog'
import * as shift from './shift'
import * as hazard from './hazard'
import * as species from './species'

const DOMAINS = {
  site,
  route,
  specimen,
  photo,
  habitat,
  altitude,
  sample,
  note,
  tag,
  sketch,
  team,
  gear,
  supply,
  draft,
  review,
  bundle,
  exportlog,
  shift,
  hazard,
  species,
}

export function domainFor(key: string) {
  const domain = DOMAINS[key as keyof typeof DOMAINS]
  if (!domain) throw new Error(`没有登记名为 ${key} 的本地领域模块`)
  return domain
}
