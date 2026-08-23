const areaFormatter = new Intl.NumberFormat('fr-CA');

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function safeJson(value) {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

function publicUrl(publicOrigin, pathname = '/') {
  return new URL(pathname, `${publicOrigin}/`).href;
}

function dateOnly(value) {
  return Number.isNaN(Date.parse(value || '')) ? null : String(value).slice(0, 10);
}

function plural(value, singular, pluralForm = `${singular}s`) {
  return `${value} ${value === 1 ? singular : pluralForm}`;
}

function naturalList(values) {
  if (values.length < 2) return values[0] || '';
  if (values.length === 2) return values.join(' et ');
  return `${values.slice(0, -1).join(', ')} et ${values.at(-1)}`;
}

function modelTypeLabel(model) {
  if (model.type === 'Plain-pied') return 'maison de plain-pied';
  if (model.type === 'Deux étages') return 'maison à deux étages';
  return model.type.toLocaleLowerCase('fr-CA');
}

function modelMetaDescription(model) {
  const intro = `Découvrez ${model.name}, ${modelTypeLabel(model)} de style ${model.style.toLocaleLowerCase('fr-CA')}, ${areaFormatter.format(model.area)} pi², ${plural(model.bedrooms, 'chambre')} et ${plural(model.bathrooms, 'salle de bain', 'salles de bain')}${model.garage ? ', avec garage' : ''}.`;
  const features = model.features.map(feature => feature.toLocaleLowerCase('fr-CA'));
  for (let count = features.length; count > 0; count -= 1) {
    const candidate = `${intro} Atouts : ${naturalList(features.slice(0, count))}.`;
    if (candidate.length <= 165) return candidate;
  }
  return metadataDescription(`${intro} Un plan personnalisable fabriqué au Québec par Maisons S. Turner.`, 165);
}

function modelConfiguration(model) {
  const levels = model.floors === 1 ? 'sur un niveau' : `sur ${model.floors} niveaux`;
  return `${model.name} développe ${areaFormatter.format(model.area)} pi² ${levels}, avec ${plural(model.bedrooms, 'chambre')} et ${plural(model.bathrooms, 'salle de bain', 'salles de bain')}${model.garage ? ' ainsi qu’un garage' : ''}.`;
}

function modelFeatureSummary(model) {
  const features = model.features.map(feature => `« ${feature} »`);
  return `Les points forts publiés pour ${model.name} sont ${naturalList(features)}.`;
}

function featureDetail(model, feature) {
  return model.featureDetails?.find(item => item.title === feature)?.copy
    || 'Cet élément fait partie des caractéristiques publiées dans la fiche officielle.';
}

function metadataDescription(text, maximum = 158) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= maximum) return clean;
  const shortened = clean.slice(0, maximum - 3).replace(/\s+\S*$/, '').trimEnd();
  return `${shortened}...`;
}

function wordpressImageVariant(url, size = '') {
  const source = String(url || '');
  const match = source.match(/^(.*?)(?:-\d+x\d+)?\.(jpe?g)$/i);
  if (!match) return source;
  return size ? `${match[1]}-${size}.${match[2]}.webp` : `${source}.webp`;
}

function modelImageSources(model) {
  const source = String(model.imageUrl || '');
  const dimensions = source.match(/-(\d+)x(\d+)\.(?:jpe?g)$/i);
  const width = dimensions ? Number(dimensions[1]) : 800;
  const height = dimensions ? Number(dimensions[2]) : 600;
  const small = wordpressImageVariant(source, '540x405');
  const medium = wordpressImageVariant(source, '773x580');
  const primary = wordpressImageVariant(source);
  return {
    primary,
    small,
    medium,
    width,
    height,
    srcset: `${small} 540w, ${medium} 773w, ${primary} ${width}w`,
  };
}

function room(model, name) {
  return model.planLevels?.flatMap(level => level.rooms).find(item => item.name === name);
}

const editorialOverrides = {
  avignon: {
    ambiance: 'Avignon mise sur une aire de jour bien découpée: un séjour de 14’-0’’ x 15’-9’’, une salle à manger distincte et une cuisine compacte. Le résultat vise une circulation simple, sans multiplier les corridors.',
    customization: 'À discuter avec Turner: l’ouverture entre cuisine et salle à manger, le rangement près de l’entrée et l’usage de la deuxième chambre comme bureau ou chambre d’appoint.',
  },
  lyon: {
    ambiance: 'Lyon conserve une enveloppe compacte, mais son séjour de 16’-6’’ x 15’-9’’ donne plus de longueur à l’aire commune. Cette proportion peut convenir à un aménagement où le salon devient le point central du quotidien.',
    customization: 'À discuter avec Turner: la disposition du mobilier dans le séjour allongé, les choix d’armoires pour la cuisine et l’équilibre entre rangement et espace libre dans les deux chambres.',
  },
  'nice-1': {
    ambiance: 'Nice 1 place les deux chambres au niveau inférieur et réserve le rez-de-chaussée aux espaces de vie. Sa salle mécanique séparée structure clairement les fonctions techniques du rez-de-jardin.',
    customization: 'À discuter avec Turner: l’orientation des terrasses, le traitement de la grande fenestration et l’accès au niveau inférieur selon la pente réelle du terrain.',
  },
  'nice-2': {
    ambiance: 'Nice 2 reprend une aire de vie généreuse à l’étage et distingue le niveau inférieur par une salle de lavage dédiée. Les dimensions différentes des chambres permettent une autre lecture du rez-de-jardin.',
    customization: 'À discuter avec Turner: l’organisation de la salle de lavage, la répartition des chambres et l’implantation des terrasses selon les vues et l’accès au terrain.',
  },
};

function idealFor(model) {
  if (model.type === 'Chalet') {
    return `${model.name} s’adresse aux projets de chalet qui veulent réunir ${plural(model.bedrooms, 'chambre')} et une aire commune tournée vers le paysage, dans une superficie annoncée de ${areaFormatter.format(model.area)} pi².`;
  }
  if (model.bedrooms >= 4) {
    return `${model.name} convient à une famille qui a besoin de ${plural(model.bedrooms, 'chambre')} sans disperser les fonctions essentielles. Ses ${areaFormatter.format(model.area)} pi² offrent une base à valider selon le rythme de vie et le terrain.`;
  }
  if (model.floors > 1) {
    return `${model.name} convient aux ménages qui veulent séparer les chambres des espaces de vie, tout en répartissant ${areaFormatter.format(model.area)} pi² sur ${model.floors} niveaux.`;
  }
  if (model.area < 1050) {
    return `${model.name} vise un projet compact avec ${plural(model.bedrooms, 'chambre')}. Sa superficie de ${areaFormatter.format(model.area)} pi² demande de prioriser clairement le rangement, le télétravail et les espaces partagés.`;
  }
  return `${model.name} offre une organisation de plain-pied pour un ménage qui privilégie une circulation simple entre les ${plural(model.bedrooms, 'chambre')} et l’aire de vie.`;
}

function terrainGuidance(model) {
  if (model.features.some(feature => /rez-de-jardin/i.test(feature))) {
    return 'Un terrain en pente peut être pertinent pour le concept de rez-de-jardin, mais l’implantation, le drainage, l’excavation et les accès doivent être confirmés avant de retenir le plan.';
  }
  if (model.garage) {
    return 'La largeur disponible, les marges de recul et l’approche véhiculaire sont à valider tôt afin d’intégrer le garage et l’entrée sans forcer l’implantation.';
  }
  if (model.floors > 1) {
    return 'La construction sur plusieurs niveaux peut limiter l’empreinte au sol. La largeur du bâtiment, les marges de recul, l’orientation et les services du terrain demeurent toutefois à confirmer.';
  }
  return 'Comme l’essentiel du programme se trouve sur un niveau, il faut valider la largeur constructible, les marges de recul, l’orientation des pièces et l’emplacement des services.';
}

function modelAmbiance(model) {
  if (editorialOverrides[model.id]?.ambiance) return editorialOverrides[model.id].ambiance;
  const livingRoom = room(model, 'Séjour');
  const featureCopy = naturalList(model.features.slice(0, 3).map(feature => feature.toLocaleLowerCase('fr-CA')));
  return `Le langage ${model.style.toLocaleLowerCase('fr-CA')} de ${model.name} s’appuie sur ${featureCopy}.${livingRoom ? ` Le séjour publié mesure ${livingRoom.dimensions}, une donnée utile pour tester l’ameublement avant de modifier le plan.` : ''}`;
}

function customizationGuidance(model) {
  if (editorialOverrides[model.id]?.customization) return editorialOverrides[model.id].customization;
  const garageCopy = model.garage ? 'l’organisation du garage et de son accès intérieur' : 'la possibilité et la pertinence d’ajouter du rangement extérieur ou un abri';
  return `À discuter avec Turner: les choix de matériaux, la position de certaines ouvertures, ${garageCopy}, ainsi que les adaptations liées au terrain. Toute modification doit être confirmée au plan et au devis.`;
}

function relatedModels(model, models, limit = 3) {
  return models
    .filter(candidate => candidate.id !== model.id)
    .map((candidate, index) => ({
      candidate,
      index,
      score: (candidate.type === model.type ? 6 : 0)
        + (candidate.style === model.style ? 3 : 0)
        + (candidate.bedrooms === model.bedrooms ? 2 : 0)
        + (candidate.garage === model.garage ? 1 : 0)
        - Math.abs(candidate.area - model.area) / 500,
    }))
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, limit)
    .map(item => item.candidate);
}

function renderDecisionProfile(model, related, publicOrigin) {
  return `<section class="decision-profile" aria-labelledby="decision-profile-title"><div class="shell"><div class="section-heading"><div><p class="eyebrow">Pour décider sans zones grises</p><h2 id="decision-profile-title">Est-ce que ${escapeHtml(model.name)} correspond à votre projet?</h2></div><p>Un point de départ pour préparer la discussion avec un conseiller, sans remplacer l’analyse du terrain ni le devis.</p></div><div class="decision-grid"><article><h3>Idéal pour</h3><p>${escapeHtml(idealFor(model))}</p></article><article><h3>Terrain à valider</h3><p>${escapeHtml(terrainGuidance(model))}</p></article><article><h3>Ambiance du modèle</h3><p>${escapeHtml(modelAmbiance(model))}</p></article><article><h3>Pistes de personnalisation</h3><p>${escapeHtml(customizationGuidance(model))}</p></article></div><div class="compare-links"><strong>À comparer avec</strong>${related.map(candidate => `<a href="${escapeHtml(publicUrl(publicOrigin, modelPath(candidate.id)))}">${escapeHtml(candidate.name)} · ${areaFormatter.format(candidate.area)} pi²</a>`).join('')}</div></div></section>`;
}

export const commercialPageScaffolds = Object.freeze([
  { path: '/maison-usinee-quebec/', intent: 'Choisir une maison usinée au Québec', published: false },
  { path: '/maison-prefabriquee-cle-en-main/', intent: 'Comprendre la portée d’un projet clé en main', published: false },
  { path: '/chalet-usine-quebec/', intent: 'Explorer les modèles de chalets usinés', published: false },
  { path: '/maison-plain-pied-usinee/', intent: 'Comparer les maisons usinées de plain-pied', published: false },
  { path: '/maison-deux-etages-usinee/', intent: 'Comparer les maisons usinées à deux étages', published: false },
  { path: '/maison-intergenerationnelle-usinee/', intent: 'Planifier une maison usinée intergénérationnelle', published: false },
  { path: '/maison-usinee-avec-garage/', intent: 'Choisir une maison usinée avec garage', published: false },
  { path: '/prix-maison-usinee-quebec/', intent: 'Planifier le prix global d’une maison usinée', published: true },
]);

export function faviconLinks(publicOrigin) {
  return `<link rel="icon" href="${escapeHtml(publicUrl(publicOrigin, '/favicon.ico'))}" sizes="any">
  <link rel="icon" type="image/png" sizes="32x32" href="${escapeHtml(publicUrl(publicOrigin, '/favicon-32x32.png'))}">
  <link rel="apple-touch-icon" sizes="180x180" href="${escapeHtml(publicUrl(publicOrigin, '/apple-touch-icon.png'))}">`;
}

function businessNode(content, publicOrigin) {
  return {
    '@type': 'HomeAndConstructionBusiness',
    '@id': `${publicUrl(publicOrigin, '/')}#business`,
    name: content.company.name,
    alternateName: 'Maisons S. Turner',
    url: publicUrl(publicOrigin, '/'),
    telephone: '+1-819-377-0570',
    email: content.company.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: '1021, rue des Ateliers',
      addressLocality: 'Trois-Rivières',
      addressRegion: 'QC',
      postalCode: 'G9B 7J5',
      addressCountry: 'CA',
    },
    areaServed: { '@type': 'AdministrativeArea', name: 'Québec' },
  };
}

function breadcrumbNode(items, canonical) {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${canonical}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function breadcrumbMarkup(items) {
  return `<nav class="breadcrumbs" aria-label="Fil d'Ariane"><ol>${items.map((item, index) => `<li>${index === items.length - 1 ? `<span aria-current="page">${escapeHtml(item.name)}</span>` : `<a href="${escapeHtml(item.url)}">${escapeHtml(item.name)}</a>`}</li>`).join('')}</ol></nav>`;
}

function pageHead({ title, description, canonical, image, type = 'website', structuredData, indexable = true, preloadImage = null }) {
  return `<meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="${indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  ${faviconLinks(new URL(canonical).origin)}
  <link rel="preconnect" href="https://maisonsturner.ca" crossorigin>
  ${preloadImage ? `<link rel="preload" as="image" type="image/webp" href="${escapeHtml(preloadImage.href)}" imagesrcset="${escapeHtml(preloadImage.srcset)}" imagesizes="${escapeHtml(preloadImage.sizes)}" fetchpriority="high">` : ''}
  <meta property="og:type" content="${escapeHtml(type)}">
  <meta property="og:locale" content="fr_CA">
  <meta property="og:site_name" content="Maisons S. Turner">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${escapeHtml(image)}">
  <meta property="og:image:alt" content="Maison usinée de Maisons S. Turner">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(image)}">
  <script type="application/ld+json">${safeJson({ '@context': 'https://schema.org', '@graph': structuredData })}</script>`;
}

const pageCss = `
:root{--ink:#101820;--navy:#0a2f43;--copper:#b45c3b;--green:#356b5b;--paper:#f6f5f1;--white:#fff;--line:#d8d5cc;--muted:#5d676d;--shell:1180px;color-scheme:light}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--white);color:var(--ink);font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;line-height:1.55;text-rendering:optimizeLegibility}img{display:block;max-width:100%}a{color:inherit;text-underline-offset:3px}button,a{touch-action:manipulation}.skip-link{position:fixed;z-index:1000;top:8px;left:8px;transform:translateY(-150%);padding:10px 14px;background:var(--white);color:var(--navy);border:2px solid var(--navy)}.skip-link:focus{transform:none}.shell{width:min(calc(100% - 40px),var(--shell));margin-inline:auto}.site-header{position:sticky;z-index:100;top:0;background:rgba(255,255,255,.96);border-bottom:1px solid var(--line)}.header-inner{min-height:72px;display:flex;align-items:center;justify-content:space-between;gap:28px}.brand{display:inline-flex;align-items:center;min-height:44px;color:var(--navy);font-family:Georgia,"Times New Roman",serif;font-size:1.35rem;font-weight:700;text-decoration:none}.brand span{color:var(--copper)}.site-nav{display:flex;align-items:center;gap:22px}.site-nav a{display:inline-flex;align-items:center;min-height:44px;font-size:.91rem;font-weight:700;text-decoration:none}.site-nav .nav-cta{padding:0 16px;color:var(--white);background:var(--navy);border-radius:6px}.breadcrumbs{padding-top:22px;color:var(--muted);font-size:.86rem}.breadcrumbs ol{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:0;padding:0}.breadcrumbs li:not(:last-child)::after{content:"/";margin-left:8px;color:#8a9296}.catalog-hero{padding:64px 0 54px;background:var(--paper);border-bottom:1px solid var(--line)}.eyebrow{margin:0 0 10px;color:var(--copper);font-size:.78rem;font-weight:800;text-transform:uppercase}.catalog-hero h1,.model-heading h1{max-width:900px;margin:0;color:var(--navy);font-family:Georgia,"Times New Roman",serif;font-size:3.75rem;line-height:1.04;letter-spacing:0}.catalog-hero p{max-width:760px;margin:22px 0 0;color:var(--muted);font-size:1.12rem}.catalog-summary{display:flex;flex-wrap:wrap;gap:10px 28px;margin-top:28px;padding-top:22px;border-top:1px solid var(--line)}.catalog-summary strong{color:var(--navy)}.catalog-section{padding:58px 0 78px}.section-heading{display:flex;align-items:end;justify-content:space-between;gap:24px;margin-bottom:24px}.section-heading h2,.related h2,.feature-section h2,.plan-section h2,.project-band h2{margin:0;color:var(--navy);font-family:Georgia,"Times New Roman",serif;font-size:2.35rem;line-height:1.12;letter-spacing:0}.section-heading p{margin:0;color:var(--muted)}.model-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}.model-card{overflow:hidden;background:var(--white);border:1px solid var(--line);border-radius:6px}.model-card>a:first-child{display:block;background:var(--paper)}.model-card img{width:100%;aspect-ratio:4/3;object-fit:cover}.model-card-body{padding:18px}.model-card-meta{margin:0;color:var(--copper);font-size:.76rem;font-weight:800;text-transform:uppercase}.model-card h2,.model-card h3{margin:5px 0 7px;color:var(--navy);font-family:Georgia,"Times New Roman",serif;font-size:1.65rem;letter-spacing:0}.model-card h2 a,.model-card h3 a{text-decoration:none}.model-card p{margin:0;color:var(--muted)}.model-card-specs{display:flex;flex-wrap:wrap;gap:7px 14px;margin-top:14px;padding-top:13px;border-top:1px solid var(--line);font-size:.84rem}.card-link{display:inline-flex;align-items:center;min-height:44px;margin-top:12px;color:var(--navy);font-weight:800}.model-heading{padding:44px 0 30px}.model-heading .lede{max-width:780px;margin:18px 0 0;color:var(--muted);font-size:1.1rem}.model-visual{width:min(100%,1440px);margin:0 auto;background:var(--paper)}.model-visual img{width:100%;max-height:680px;aspect-ratio:16/7;object-fit:cover}.model-details{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(300px,.65fr);gap:56px;padding:56px 0 68px}.model-copy h2{margin:0 0 14px;color:var(--navy);font-family:Georgia,"Times New Roman",serif;font-size:2.35rem;letter-spacing:0}.model-copy p{max-width:740px;margin:0;color:var(--muted);font-size:1.04rem}.feature-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:26px 0 0;padding:0;list-style:none}.feature-list li{padding:13px 15px;border-left:4px solid var(--green);background:var(--paper);font-weight:700}.spec-panel{align-self:start;border-top:5px solid var(--copper);background:var(--navy);color:var(--white);padding:24px}.spec-panel h2{margin:0 0 18px;font-family:Georgia,"Times New Roman",serif;font-size:1.7rem;letter-spacing:0}.spec-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;margin:0;background:rgba(255,255,255,.18)}.spec-list div{min-height:92px;padding:15px;background:var(--navy)}.spec-list dt{font-size:.75rem;color:#c9d6dc}.spec-list dd{margin:4px 0 0;font-family:Georgia,"Times New Roman",serif;font-size:1.35rem}.source-note{margin:18px 0 0;font-size:.78rem;color:#c9d6dc}.source-note a{min-height:44px;display:inline-flex;align-items:center}.feature-section{padding:54px 0;background:var(--paper);border-block:1px solid var(--line)}.related{padding:58px 0 70px}.related .model-grid{margin-top:22px}.project-band{padding:58px 0;background:var(--green);color:var(--white)}.project-band .shell{display:flex;align-items:center;justify-content:space-between;gap:36px}.project-band h2{color:var(--white)}.project-band p{max-width:680px;margin:10px 0 0;color:#e0ece8}.button-row{display:flex;flex-wrap:wrap;gap:10px}.button{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 18px;border:1px solid var(--white);border-radius:6px;font-weight:800;text-decoration:none;white-space:nowrap}.button-primary{background:var(--white);color:var(--green)}.button-secondary{color:var(--white)}.site-footer{padding:34px 0;background:var(--ink);color:#d9e0e3}.footer-inner{display:flex;justify-content:space-between;gap:28px}.footer-inner p{margin:0}.footer-inner a{display:inline-flex;align-items:center;min-height:44px}:focus-visible{outline:3px solid #e5a84b;outline-offset:3px}
.model-narrative{display:grid;gap:12px}.feature-list li{font-weight:400}.feature-list strong,.feature-list span{display:block}.feature-list strong{color:var(--navy)}.feature-list span{margin-top:4px;color:var(--muted);font-size:.9rem}.feature-section p{max-width:780px;color:var(--muted)}
.plan-section{padding:58px 0}.plan-section>p{max-width:780px;color:var(--muted)}.plan-levels{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:28px;margin-top:28px}.plan-level{border-top:4px solid var(--green);padding-top:16px}.plan-level h3{margin:0 0 10px;color:var(--navy);font-family:Georgia,"Times New Roman",serif;font-size:1.55rem}.room-list{margin:0}.room-list div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;padding:9px 0;border-bottom:1px solid var(--line)}.room-list dt{font-weight:700}.room-list dd{margin:0;color:var(--muted);text-align:right}
.spec-list dd{font-size:1.25rem;overflow-wrap:anywhere}
.model-heading .button-row{margin-top:24px}.model-heading .button{border-color:var(--navy)}.model-heading .button-primary{background:var(--navy);color:var(--white)}.model-heading .button-secondary{color:var(--navy)}
.decision-profile{padding:64px 0;background:var(--navy);color:var(--white)}.decision-profile .section-heading h2{color:var(--white)}.decision-profile .section-heading>p{max-width:430px;color:#c9d6dc}.decision-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;margin-top:28px;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.18)}.decision-grid article{padding:24px;background:var(--navy)}.decision-grid h3{margin:0 0 8px;color:#f1b586;font-family:Georgia,"Times New Roman",serif;font-size:1.35rem;letter-spacing:0}.decision-grid p{margin:0;color:#dbe5e9}.compare-links{display:flex;flex-wrap:wrap;align-items:center;gap:10px 20px;margin-top:24px}.compare-links a{display:inline-flex;min-height:44px;align-items:center;color:var(--white);font-weight:700}
.content-hero{padding:72px 0 60px;background:var(--paper);border-bottom:1px solid var(--line)}.content-hero h1{max-width:900px;margin:0;color:var(--navy);font-family:Georgia,"Times New Roman",serif;font-size:3.7rem;line-height:1.04;letter-spacing:0}.content-hero .lede{max-width:780px;margin:20px 0 0;color:var(--muted);font-size:1.12rem}.content-section{padding:62px 0}.content-section.alt{background:var(--paper);border-block:1px solid var(--line)}.content-section h2{max-width:820px;margin:0;color:var(--navy);font-family:Georgia,"Times New Roman",serif;font-size:2.45rem;line-height:1.12;letter-spacing:0}.content-section>.shell>p{max-width:780px;color:var(--muted)}.factor-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;margin-top:30px}.factor-grid article{padding-top:18px;border-top:4px solid var(--green)}.factor-grid h3{margin:0;color:var(--navy);font-size:1rem}.factor-grid p{margin:8px 0 0;color:var(--muted)}.scope-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:28px 0 0;padding:0;list-style:none}.scope-list li{padding:16px 18px;background:var(--white);border:1px solid var(--line)}.faq-stack{display:grid;gap:1px;margin-top:26px;background:var(--line);border:1px solid var(--line)}.faq-stack article{padding:20px;background:var(--white)}.faq-stack h3{margin:0;color:var(--navy);font-size:1rem}.faq-stack p{margin:8px 0 0;color:var(--muted)}.future-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:28px}.future-fields div{padding-top:16px;border-top:3px solid var(--copper)}.future-fields strong,.future-fields span{display:block}.future-fields span{margin-top:5px;color:var(--muted)}
.content-hero .button-row{margin-top:26px}.content-hero .button{border-color:var(--navy)}.content-hero .button-primary{background:var(--navy);color:var(--white)}.content-hero .button-secondary{color:var(--navy)}
@media(max-width:900px){.model-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.model-details{grid-template-columns:1fr;gap:34px}.spec-panel{width:100%}.project-band .shell{align-items:flex-start;flex-direction:column}.catalog-hero h1,.model-heading h1,.content-hero h1{font-size:3rem}.factor-grid,.future-fields{grid-template-columns:1fr 1fr}}
@media(max-width:640px){.shell{width:min(calc(100% - 28px),var(--shell))}.header-inner{min-height:64px;align-items:flex-start;flex-direction:column;gap:0;padding:8px 0}.site-nav{width:100%;justify-content:flex-start;gap:14px;overflow-x:auto}.site-nav a{font-size:.78rem}.site-nav .nav-cta{padding:0 10px}.catalog-hero,.content-hero{padding:44px 0}.catalog-hero h1,.model-heading h1,.content-hero h1{font-size:2.45rem}.catalog-hero p,.model-heading .lede,.content-hero .lede{font-size:1rem}.catalog-section,.related{padding:42px 0 54px}.section-heading{align-items:flex-start;flex-direction:column;gap:8px}.section-heading h2,.related h2,.feature-section h2,.plan-section h2,.project-band h2,.model-copy h2,.content-section h2{font-size:1.95rem}.model-grid,.decision-grid,.factor-grid,.scope-list,.future-fields{grid-template-columns:1fr}.model-visual img{aspect-ratio:4/3}.model-details{padding:40px 0 50px}.feature-list{grid-template-columns:1fr}.button{white-space:normal;text-align:center}.model-heading .button-row{align-items:stretch;flex-direction:column}.model-heading .button{width:100%}.footer-inner{flex-direction:column;gap:8px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;

function sharedHeader(publicOrigin) {
  return `<a class="skip-link" href="#contenu">Aller au contenu</a>
  <header class="site-header"><div class="shell header-inner">
    <a class="brand" href="${escapeHtml(publicUrl(publicOrigin, '/'))}">Maisons S. <span>Turner</span></a>
    <nav class="site-nav" aria-label="Navigation principale">
      <a href="${escapeHtml(publicUrl(publicOrigin, '/modeles/'))}">Modèles</a>
      <a href="${escapeHtml(publicUrl(publicOrigin, '/prix-maison-usinee-quebec/'))}">Prix et budget</a>
      <a href="${escapeHtml(publicUrl(publicOrigin, '/#processus'))}">Démarche</a>
      <a class="nav-cta" href="${escapeHtml(publicUrl(publicOrigin, '/#contact'))}">Parler du projet</a>
    </nav>
  </div></header>`;
}

function sharedFooter(content, publicOrigin) {
  return `<footer class="site-footer"><div class="shell footer-inner"><p><strong>Maisons S. Turner</strong><br>${escapeHtml(content.company.address)}</p><p><a href="tel:+18193770570">${escapeHtml(content.company.phone)}</a><br><a href="mailto:${escapeHtml(content.company.email)}">${escapeHtml(content.company.email)}</a></p><p><a href="${escapeHtml(publicUrl(publicOrigin, '/modeles/'))}">Tous les modèles</a><br><a href="${escapeHtml(publicUrl(publicOrigin, '/prix-maison-usinee-quebec/'))}">Prix et budget</a><br><a href="${escapeHtml(publicUrl(publicOrigin, '/realisations/'))}">Réalisations</a></p></div></footer>`;
}

function modelCard(model, publicOrigin, headingLevel = 2) {
  const path = publicUrl(publicOrigin, modelPath(model.id));
  const Heading = `h${headingLevel}`;
  const image = modelImageSources(model);
  return `<article class="model-card">
    <a href="${escapeHtml(path)}" aria-label="Voir le modèle ${escapeHtml(model.name)}"><img src="${escapeHtml(image.small)}" srcset="${escapeHtml(image.small)} 540w, ${escapeHtml(image.medium)} 773w" sizes="(max-width: 640px) calc(100vw - 28px), (max-width: 900px) 50vw, 380px" width="540" height="405" alt="Maison modèle ${escapeHtml(model.name)}" loading="lazy" decoding="async"></a>
    <div class="model-card-body">
      <p class="model-card-meta">${escapeHtml(model.type)} · ${escapeHtml(model.style)}</p>
      <${Heading}><a href="${escapeHtml(path)}">${escapeHtml(model.name)}</a></${Heading}>
      <p>${escapeHtml(model.description)}</p>
      <div class="model-card-specs"><span>${areaFormatter.format(model.area)} pi²</span><span>${plural(model.bedrooms, 'chambre')}</span><span>${plural(model.bathrooms, 'salle de bain', 'salles de bain')}</span></div>
      <a class="card-link" href="${escapeHtml(path)}">Voir la fiche</a>
    </div>
  </article>`;
}

function renderPlanSection(model) {
  if (!model.planLevels?.length) return '';
  const levels = model.planLevels.map((level, levelIndex) => {
    const headingId = `plan-${model.id}-${levelIndex}`;
    const rooms = level.rooms.map(room => `<div><dt>${escapeHtml(room.name)}</dt><dd>${escapeHtml(room.dimensions)}</dd></div>`).join('');
    return `<section class="plan-level" aria-labelledby="${headingId}"><h3 id="${headingId}">${escapeHtml(level.name)}</h3><dl class="room-list">${rooms}</dl></section>`;
  }).join('');
  return `<section class="shell plan-section" aria-labelledby="plan-layout-title"><h2 id="plan-layout-title">Pièces et dimensions du modèle ${escapeHtml(model.name)}</h2><p>Les dimensions ci-dessous proviennent du plan publié pour ${escapeHtml(model.name)}. Elles servent de référence et doivent être confirmées avec l'équipe Turner lors de la personnalisation.</p><div class="plan-levels">${levels}</div></section>`;
}

export function modelPath(id) {
  return `/modeles/${encodeURIComponent(String(id))}/`;
}

export function renderCatalogPage({ content, publicOrigin, indexable = true }) {
  const canonical = publicUrl(publicOrigin, '/modeles/');
  const home = publicUrl(publicOrigin, '/');
  const title = 'Modèles de maisons usinées | Maisons S. Turner';
  const description = metadataDescription(`Explorez ${content.models.length} modèles de maisons et chalets usinés personnalisables: plain-pied, deux étages et chalets fabriqués au Québec.`);
  const breadcrumbs = [{ name: 'Accueil', url: home }, { name: 'Modèles', url: canonical }];
  const structuredData = [
    businessNode(content, publicOrigin),
    {
      '@type': 'CollectionPage',
      '@id': canonical,
      url: canonical,
      name: title,
      description,
      inLanguage: 'fr-CA',
      breadcrumb: { '@id': `${canonical}#breadcrumb` },
      mainEntity: { '@id': `${canonical}#models` },
    },
    breadcrumbNode(breadcrumbs, canonical),
    {
      '@type': 'ItemList',
      '@id': `${canonical}#models`,
      name: 'Catalogue des modèles Maisons S. Turner',
      numberOfItems: content.models.length,
      itemListElement: content.models.map((model, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: model.name,
        url: publicUrl(publicOrigin, modelPath(model.id)),
      })),
    },
  ];
  const typeCount = new Set(content.models.map(model => model.type)).size;
  const styleCount = new Set(content.models.flatMap(model => model.styles)).size;
  return `<!doctype html><html lang="fr-CA"><head>${pageHead({ title, description, canonical, image: content.models[0].imageUrl, structuredData, indexable })}<style>${pageCss}</style></head><body>
  ${sharedHeader(publicOrigin)}
  <main id="contenu">
    <div class="shell">${breadcrumbMarkup(breadcrumbs)}</div>
    <section class="catalog-hero"><div class="shell"><p class="eyebrow">Catalogue officiel</p><h1>Modèles de maisons usinées</h1><p>${escapeHtml(description)}</p><div class="catalog-summary"><span><strong>${content.models.length}</strong> modèles</span><span><strong>${typeCount}</strong> collections</span><span><strong>${styleCount}</strong> styles</span><span>Livraison annoncée partout au Québec</span></div></div></section>
    <section class="catalog-section"><div class="shell"><div class="section-heading"><h2>Choisir un plan de départ</h2><p>Les dimensions et options finales sont confirmées avec un conseiller.</p></div><div class="model-grid">${content.models.map(model => modelCard(model, publicOrigin)).join('')}</div></div></section>
    <section class="project-band"><div class="shell"><div><h2>Votre terrain. Vos besoins. Un plan adapté.</h2><p>Présentez votre projet à l'équipe Turner pour valider le modèle, les modifications possibles et la portée du mandat.</p></div><div class="button-row"><a class="button button-primary" href="${escapeHtml(publicUrl(publicOrigin, '/#contact'))}">Demander une estimation</a><a class="button button-secondary" href="${escapeHtml(publicUrl(publicOrigin, '/prix-maison-usinee-quebec/'))}">Comprendre le budget</a><a class="button button-secondary" href="tel:+18193770570">Parler à un conseiller</a></div></div></section>
  </main>${sharedFooter(content, publicOrigin)}</body></html>`;
}

export function renderModelPage({ model, content, publicOrigin, indexable = true }) {
  const canonical = publicUrl(publicOrigin, modelPath(model.id));
  const home = publicUrl(publicOrigin, '/');
  const catalog = publicUrl(publicOrigin, '/modeles/');
  const detailedTitle = `Maison ${model.name} — ${model.bedrooms} ch., ${areaFormatter.format(model.area)} pi² | Maisons S. Turner`;
  const title = detailedTitle.length <= 65 ? detailedTitle : `Modèle ${model.name} | Maisons S. Turner`;
  const description = modelMetaDescription(model);
  const breadcrumbs = [{ name: 'Accueil', url: home }, { name: 'Modèles', url: catalog }, { name: model.name, url: canonical }];
  const related = relatedModels(model, content.models);
  const image = modelImageSources(model);
  const structuredData = [
    businessNode(content, publicOrigin),
    {
      '@type': 'WebPage',
      '@id': canonical,
      url: canonical,
      name: title,
      description,
      inLanguage: 'fr-CA',
      breadcrumb: { '@id': `${canonical}#breadcrumb` },
      mainEntity: { '@id': `${canonical}#model` },
      dateModified: model.sourceLastModified || content.verifiedAt,
    },
    breadcrumbNode(breadcrumbs, canonical),
    {
      '@type': 'Product',
      '@id': `${canonical}#model`,
      name: `Modèle de maison ${model.name}`,
      url: canonical,
      image: [image.primary],
      description,
      category: `${model.type} · ${model.style}`,
      brand: { '@type': 'Brand', name: 'Maisons S. Turner' },
      manufacturer: { '@id': `${home}#business` },
      additionalProperty: [
        { '@type': 'PropertyValue', name: 'Superficie', value: model.area, unitCode: 'FTK', unitText: 'pi²' },
        { '@type': 'PropertyValue', name: 'Chambres', value: model.bedrooms },
        { '@type': 'PropertyValue', name: 'Salles de bain', value: model.bathrooms },
        { '@type': 'PropertyValue', name: 'Étages', value: model.floors },
        { '@type': 'PropertyValue', name: 'Garage', value: model.garage ? 'Oui' : 'Non' },
        { '@type': 'PropertyValue', name: 'Points forts', value: model.features.join(', ') },
      ],
    },
  ];
  const sourceDate = dateOnly(model.sourceLastModified);
  return `<!doctype html><html lang="fr-CA"><head>${pageHead({ title, description, canonical, image: image.primary, type: 'product', structuredData, indexable, preloadImage: { href: image.primary, srcset: image.srcset, sizes: '100vw' } })}<style>${pageCss}</style></head><body>
  ${sharedHeader(publicOrigin)}
  <main id="contenu">
    <div class="shell">${breadcrumbMarkup(breadcrumbs)}</div>
    <section class="shell model-heading"><p class="eyebrow">${escapeHtml(model.type)} · ${escapeHtml(model.style)}</p><h1>Modèle de maison ${escapeHtml(model.name)}</h1><p class="lede">${escapeHtml(description)}</p><div class="button-row"><a class="button button-primary" href="${escapeHtml(publicUrl(publicOrigin, `/?modele=${encodeURIComponent(model.id)}#contact`))}">Demander une estimation pour ${escapeHtml(model.name)}</a><a class="button button-secondary" href="${escapeHtml(publicUrl(publicOrigin, `/?comparer=${encodeURIComponent(model.id)}#modeles`))}">Comparer ce modèle</a></div></section>
    <figure class="model-visual"><img src="${escapeHtml(image.primary)}" srcset="${escapeHtml(image.srcset)}" sizes="100vw" width="${image.width}" height="${image.height}" alt="Maison modèle ${escapeHtml(model.name)}" fetchpriority="high" decoding="async"></figure>
    <section class="shell model-details" aria-labelledby="model-overview-title"><div class="model-copy"><h2 id="model-overview-title">Portrait du modèle ${escapeHtml(model.name)}</h2><div class="model-narrative"><p>${escapeHtml(model.sourceDescription || model.description)}</p><p>${escapeHtml(modelConfiguration(model))}</p><p>${escapeHtml(modelFeatureSummary(model))}</p></div><ul class="feature-list">${model.features.map(feature => `<li><strong>${escapeHtml(feature)}</strong><span>${escapeHtml(featureDetail(model, feature))}</span></li>`).join('')}</ul></div><aside class="spec-panel" aria-labelledby="spec-title"><h2 id="spec-title">Caractéristiques</h2><dl class="spec-list"><div><dt>Superficie</dt><dd>${areaFormatter.format(model.area)} pi²</dd></div><div><dt>Chambres</dt><dd>${model.bedrooms}</dd></div><div><dt>Salles de bain</dt><dd>${model.bathrooms}</dd></div><div><dt>Étages</dt><dd>${model.floors}</dd></div><div><dt>Garage</dt><dd>${model.garage ? 'Oui' : 'Non'}</dd></div><div><dt>Style</dt><dd>${escapeHtml(model.style)}</dd></div></dl><p class="source-note">Données de la fiche Turner${sourceDate ? `, mise à jour le ${escapeHtml(sourceDate)}` : ''}. <a href="${escapeHtml(model.sourceUrl)}" target="_blank" rel="noreferrer">Consulter la source officielle</a></p></aside></section>
    <section class="feature-section"><div class="shell"><h2>Adapter ${escapeHtml(model.name)} à votre projet</h2><p>Ces caractéristiques constituent le point de départ publié pour ${escapeHtml(model.name)}. L'équipe Turner peut confirmer les adaptations réalisables, les inclusions et les coûts selon le terrain et le devis.</p></div></section>
    ${renderDecisionProfile(model, related, publicOrigin)}
    ${renderPlanSection(model)}
    <section class="related"><div class="shell"><h2>Autres modèles à explorer</h2><div class="model-grid">${related.map(candidate => modelCard(candidate, publicOrigin, 3)).join('')}</div></div></section>
    <section class="project-band"><div class="shell"><div><h2>Discuter du modèle ${escapeHtml(model.name)}</h2><p>Validez le plan, le terrain, les inclusions et les adaptations qui comptent pour votre projet.</p></div><div class="button-row"><a class="button button-primary" href="${escapeHtml(publicUrl(publicOrigin, `/?modele=${encodeURIComponent(model.id)}#contact`))}">Demander une estimation pour ${escapeHtml(model.name)}</a><a class="button button-secondary" href="tel:+18193770570">Parler à un conseiller</a><a class="button button-secondary" href="${escapeHtml(catalog)}">Tous les modèles</a></div></div></section>
  </main>${sharedFooter(content, publicOrigin)}</body></html>`;
}

const priceFaqItems = [
  {
    question: 'Pourquoi aucun prix fixe n’est-il affiché?',
    answer: 'Le modèle de départ ne suffit pas à établir le coût total. Le terrain, la fondation, les raccordements, les choix de finition, la portée confiée à Turner et les conditions de chantier doivent être confirmés.',
  },
  {
    question: 'La fondation est-elle incluse dans le prix de la maison?',
    answer: 'Les composantes publiées distinguent la maison fabriquée, les options possibles et les travaux qui peuvent relever du client. La fondation, l’excavation et leur coordination doivent être clarifiées dans le devis du projet.',
  },
  {
    question: 'Puis-je faire certains travaux moi-même?',
    answer: 'Turner indique que le client peut prendre certains travaux en charge. Les responsabilités, l’échéancier, les interfaces entre entrepreneurs et les exigences de garantie doivent être écrits avant le contrat.',
  },
  {
    question: 'Quelle est la prochaine étape pour obtenir une estimation?',
    answer: 'Choisissez un ou quelques modèles, rassemblez l’information disponible sur le terrain et préparez une enveloppe budgétaire globale. Un conseiller pourra ensuite préciser les hypothèses et les éléments à chiffrer.',
  },
];

export const realizationProjectFields = Object.freeze([
  'name',
  'region',
  'startingModel',
  'area',
  'style',
  'mainChanges',
  'gallery',
  'story',
]);

export function renderPriceGuidePage({ content, publicOrigin, indexable = true }) {
  const canonical = publicUrl(publicOrigin, '/prix-maison-usinee-quebec/');
  const home = publicUrl(publicOrigin, '/');
  const catalog = publicUrl(publicOrigin, '/modeles/');
  const title = 'Prix d’une maison usinée au Québec | Maisons S. Turner';
  const description = 'Comprenez les éléments qui influencent le prix global d’une maison usinée au Québec: modèle, terrain, fondation, raccordements, options et portée des travaux.';
  const breadcrumbs = [{ name: 'Accueil', url: home }, { name: 'Prix d’une maison usinée', url: canonical }];
  const structuredData = [
    businessNode(content, publicOrigin),
    {
      '@type': 'WebPage',
      '@id': canonical,
      url: canonical,
      name: title,
      description,
      inLanguage: 'fr-CA',
      breadcrumb: { '@id': `${canonical}#breadcrumb` },
      dateModified: content.verifiedAt,
    },
    breadcrumbNode(breadcrumbs, canonical),
    {
      '@type': 'FAQPage',
      '@id': `${canonical}#faq`,
      mainEntity: priceFaqItems.map(item => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    },
  ];
  const heroImage = modelImageSources(content.models[0]).primary;
  const includedItems = content.inclusionGroups[0]?.items?.slice(0, 8) || [];
  const featuredModels = [
    content.models.find(model => model.id === 'avignon'),
    content.models.find(model => model.id === 'prague'),
    content.models.find(model => model.id === 'turenne'),
  ].filter(Boolean);
  return `<!doctype html><html lang="fr-CA"><head>${pageHead({ title, description, canonical, image: heroImage, structuredData, indexable })}<style>${pageCss}</style></head><body>
  ${sharedHeader(publicOrigin)}
  <main id="contenu">
    <div class="shell">${breadcrumbMarkup(breadcrumbs)}</div>
    <section class="content-hero"><div class="shell"><p class="eyebrow">Planification budgétaire</p><h1>Prix d’une maison usinée au Québec</h1><p class="lede">Le bon chiffre n’est pas seulement le prix du modèle. Il faut additionner la maison, le terrain, les travaux de chantier, les choix et une marge réaliste, puis faire confirmer chaque responsabilité.</p><div class="button-row"><a class="button button-primary" href="${escapeHtml(publicUrl(publicOrigin, '/#planificateur'))}">Planifier mon budget</a><a class="button button-secondary" href="${escapeHtml(catalog)}">Explorer les modèles</a></div></div></section>
    <section class="content-section"><div class="shell"><h2>Ce qui influence le coût global du projet</h2><p>Deux maisons basées sur le même modèle peuvent mener à des budgets différents. Les six groupes ci-dessous doivent être documentés avant de comparer des estimations.</p><div class="factor-grid"><article><h3>Modèle et superficie</h3><p>Le nombre de modules, les niveaux, la superficie, les chambres et la présence d’un garage influencent la portée de départ.</p></article><article><h3>Personnalisation</h3><p>Les changements au plan, les ouvertures, les matériaux et les choix de finition doivent être validés techniquement puis chiffrés.</p></article><article><h3>Terrain et accès</h3><p>La pente, la capacité portante, les marges, l’accès des équipements et les règles municipales peuvent modifier le chantier.</p></article><article><h3>Excavation et fondation</h3><p>Le type de fondation, le drainage, le remblai et les conditions de sol doivent être définis à partir du projet réel.</p></article><article><h3>Raccordements et préparation du chantier</h3><p>Électricité, plomberie, eau, égout ou installation septique, entrée et coordination des intervenants sont à prévoir selon le site.</p></article><article><h3>Portée et échéancier</h3><p>Les travaux confiés à Turner, ceux conservés par le client et l’ordre des interventions doivent être écrits sans zones grises.</p></article></div></div></section>
    <section class="content-section alt"><div class="shell"><h2>Ce qui peut faire partie de la maison fabriquée</h2><p>La liste finale dépend du modèle et du devis. Le contenu officiel Turner présente notamment les composantes suivantes; elles doivent être confirmées au contrat.</p><ul class="scope-list">${includedItems.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div></section>
    <section class="content-section"><div class="shell"><h2>Ce qui est souvent à prévoir autour de la maison</h2><p>Le terrain et le chantier créent une part importante de l’écart entre un prix de modèle et un budget de projet. Préparez au minimum les informations sur l’excavation, la fondation, le drainage, les raccordements, l’accès, les permis, les services et les travaux conservés par le client.</p><p>Une estimation personnalisée est nécessaire parce que ces éléments ne peuvent pas être déduits de la superficie seule. Le planificateur du site sert à organiser les hypothèses; il ne constitue pas une soumission.</p></div></section>
    <section class="content-section alt"><div class="shell"><div class="section-heading"><h2>Trois points de départ à comparer</h2><p>Compact, familial ou avec garage: le plan influence le budget, mais ne le résume pas.</p></div><div class="model-grid">${featuredModels.map(model => modelCard(model, publicOrigin, 3)).join('')}</div></div></section>
    <section class="content-section" id="faq"><div class="shell"><h2>Questions fréquentes sur le prix</h2><div class="faq-stack">${priceFaqItems.map(item => `<article><h3>${escapeHtml(item.question)}</h3><p>${escapeHtml(item.answer)}</p></article>`).join('')}</div></div></section>
    <section class="project-band"><div class="shell"><div><h2>Transformez une enveloppe en prochaines décisions</h2><p>Choisissez vos modèles, documentez le terrain et préparez les postes à confirmer avec l’équipe Turner.</p></div><div class="button-row"><a class="button button-primary" href="${escapeHtml(publicUrl(publicOrigin, '/#planificateur'))}">Planifier mon budget</a><a class="button button-secondary" href="${escapeHtml(publicUrl(publicOrigin, '/#contact'))}">Parler à un conseiller</a></div></div></section>
  </main>${sharedFooter(content, publicOrigin)}</body></html>`;
}

export function renderRealizationsPage({ content, publicOrigin }) {
  const canonical = publicUrl(publicOrigin, '/realisations/');
  const home = publicUrl(publicOrigin, '/');
  const title = 'Réalisations | Maisons S. Turner';
  const description = 'Une future sélection de projets Maisons S. Turner documentés avec leur région, modèle de départ, adaptations et photos réelles.';
  const breadcrumbs = [{ name: 'Accueil', url: home }, { name: 'Réalisations', url: canonical }];
  const structuredData = [
    businessNode(content, publicOrigin),
    {
      '@type': 'WebPage',
      '@id': canonical,
      url: canonical,
      name: title,
      description,
      inLanguage: 'fr-CA',
      breadcrumb: { '@id': `${canonical}#breadcrumb` },
    },
    breadcrumbNode(breadcrumbs, canonical),
  ];
  return `<!doctype html><html lang="fr-CA"><head>${pageHead({ title, description, canonical, image: modelImageSources(content.models[0]).primary, structuredData, indexable: false })}<style>${pageCss}</style></head><body>
  ${sharedHeader(publicOrigin)}
  <main id="contenu">
    <div class="shell">${breadcrumbMarkup(breadcrumbs)}</div>
    <section class="content-hero"><div class="shell"><p class="eyebrow">Projets livrés</p><h1>Réalisations Maisons S. Turner</h1><p class="lede">Les premières réalisations documentées seront ajoutées ici lorsque les photos, les modifications et l’autorisation de publication auront été validées. Aucun projet fictif n’est présenté comme une construction livrée.</p></div></section>
    <section class="content-section"><div class="shell"><h2>Des projets racontés avec des faits</h2><p>Chaque réalisation future montrera le point de départ et les décisions qui ont transformé le modèle, afin d’aider les visiteurs à distinguer l’inspiration du contenu contractuel.</p><div class="future-fields"><div><strong>Contexte</strong><span>Région, terrain et besoins du ménage.</span></div><div><strong>Plan de départ</strong><span>Modèle, superficie et style retenus.</span></div><div><strong>Adaptations</strong><span>Modifications principales confirmées au projet.</span></div><div><strong>Photos réelles</strong><span>Galerie autorisée et légendes utiles.</span></div><div><strong>Récit du projet</strong><span>Décisions, contraintes et résultat livré.</span></div><div><strong>Prochaine étape</strong><span>Un lien vers le modèle et une demande semblable.</span></div></div></div></section>
    <section class="project-band"><div class="shell"><div><h2>Commencez par un plan de départ</h2><p>En attendant les premières études de cas, explorez les fiches officielles ou présentez directement votre terrain et vos priorités.</p></div><div class="button-row"><a class="button button-primary" href="${escapeHtml(publicUrl(publicOrigin, '/modeles/'))}">Explorer les modèles</a><a class="button button-secondary" href="${escapeHtml(publicUrl(publicOrigin, '/#contact'))}">Parler à un conseiller</a></div></div></section>
  </main>${sharedFooter(content, publicOrigin)}</body></html>`;
}

export function buildSitemapXml({ content, publicOrigin }) {
  const entries = [
    { path: '/', lastmod: dateOnly(content.verifiedAt), changefreq: 'weekly', priority: '1.0' },
    { path: '/modeles/', lastmod: dateOnly(content.verifiedAt), changefreq: 'weekly', priority: '0.9' },
    { path: '/prix-maison-usinee-quebec/', lastmod: dateOnly(content.verifiedAt), changefreq: 'monthly', priority: '0.8' },
    ...content.models.map(model => ({ path: modelPath(model.id), lastmod: dateOnly(model.sourceLastModified) || dateOnly(content.verifiedAt), changefreq: 'monthly', priority: '0.8' })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(entry => `  <url>\n    <loc>${escapeHtml(publicUrl(publicOrigin, entry.path))}</loc>\n    <lastmod>${escapeHtml(entry.lastmod)}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`).join('\n')}\n</urlset>\n`;
}
