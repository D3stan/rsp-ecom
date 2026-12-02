import { createRoot } from 'react-dom/client';
import CylinderHeadsExperience, { type Variant } from '../components/cylinder-heads/experience';
import './preview.css';

/**
 * Standalone static build of the cylinder-heads page for Dokploy previews (compose stacks get no PR previews).
 * No Laravel: copy comes straight from lang/*.json (only the `cylinder_heads` group is bundled) and the CTA
 * points at the live shop. Built by vite.cylinder-heads-preview.config.ts, served by docker/cylinder-heads-preview.
 */
type Copy = Record<string, string>;

const dictionaries = import.meta.glob<Copy>('../../../lang/*.json', { eager: true, import: 'cylinder_heads' });
const byLocale = Object.fromEntries(Object.entries(dictionaries).map(([path, copy]) => [path.match(/(\w+)\.json$/)![1], copy]));

const params = new URLSearchParams(window.location.search);
const copy = byLocale[params.get('lang') ?? navigator.language.slice(0, 2)] ?? byLocale.en;
const t = (key: string) => copy[key.replace(/^cylinder_heads\./, '')] ?? byLocale.en[key.replace(/^cylinder_heads\./, '')] ?? key;

document.title = `${t('cylinder_heads.head_title')} – RSP`;

createRoot(document.getElementById('root')!).render(
    <CylinderHeadsExperience variant={(Number(params.get('v')) || 1) as Variant} t={t} productsHref="https://rsp-industries.com/products" />,
);
