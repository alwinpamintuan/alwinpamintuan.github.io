import { parse } from 'yaml';
import { homeSchema } from '../lib/projects';
import homeSource from '../content/home.yml?raw';

export const home = homeSchema.parse(parse(homeSource));
