import { arrived } from '../count';
arrived(location.pathname.split('/').pop()?.replace('.html', '') || 'home');
