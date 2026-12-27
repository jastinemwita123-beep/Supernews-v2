
(() => {
  'use strict';

  const $ = id => document.getElementById(id);

  const cfg = window.SUPERNEWS_CONFIG || {};

  const list = $('articleList');
  const cats = $('categoryBar');
  const search = $('searchBox');
  const more = $('loadMore');
  const langToggle = $('langToggle');
  const introTitle = $('introTitle');
  const introText = $('introText');
  const year = $('year');

  // Hakikisha HTML muhimu ipo
  if (!list || !cats || !search || !more || !langToggle) {
    console.error('SUPERNEWS: Baadhi ya HTML elements hazipo.');
    return;
  }

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  // Lugha
  let lang = 'sw';

  try {
    lang = localStorage.getItem('supernews_lang') || 'sw';
  } catch (_) {}

  if (!['sw', 'en'].includes(lang)) lang = 'sw';

  let all = [];
  let active = 'all';
  let shown = 8;

  const t = {
    sw: {
      intro: 'Habari na makala zenye maana.',
      welcome: 'Karibu SUPERNEWS! — Tanzania Yetu, Habari Zetu.',
      search: 'Tafuta makala...',
      all: 'Zote',
      none: 'Bado hakuna makala zilizochapishwa',
      empty: 'Hakuna makala iliyopatikana',
      read: 'Soma makala',
      more: 'Onyesha makala zaidi',
      category: 'Makala',
      loading: 'Inapakia makala...',
      error: 'Imeshindikana kupakia makala. Tafadhali jaribu tena.',
      connection: 'Supabase bado haijaunganishwa.',
      home: 'Mwanzo'
    },
    en: {
      intro: 'News and articles that matter.',
      welcome: 'Welcome to SUPERNEWS! — Our Tanzania, Our Stories.',
      search: 'Search articles...',
      all: 'All',
      none: 'No articles have been published yet',
      empty: 'No articles found',
      read: 'Read article',
      more: 'Load more',
      category: 'Article',
      loading: 'Loading articles...',
      error: 'Could not load articles. Please try again.',
      connection: 'Supabase is not connected.',
      home: 'Home'
    }
  };

  // Kuchagua lugha ya maudhui
  const val = (a, sw, en) => {
    if (lang === 'en') return a[en] || a[sw] || '';
    return a[sw] || a[en] || '';
  };

  // Tarehe
  const date = value => {
    if (!value) return '';

    const d = new Date(value);

    if (Number.isNaN(d.getTime())) return '';

    return d.toLocaleDateString(
      lang === 'en' ? 'en-US' : 'sw-TZ',
      {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }
    );
  };

  // Tengeneza ujumbe salama
  function showMessage(message) {
    list.replaceChildren();

    const box = document.createElement('div');
    box.className = 'empty';

    const heading = document.createElement('h2');
    heading.textContent = 'SUPERNEWS!';

    const paragraph = document.createElement('p');
    paragraph.textContent = message;

    box.append(heading, paragraph);
    list.appendChild(box);

    more.hidden = true;
  }

  // Hakiki URL ya picha
  function safeImageUrl(value) {
    if (!value) return '';

    try {
      const url = new URL(value, window.location.origin);

      if (url.protocol !== 'https:') return '';

      return url.href;
    } catch (_) {
      return '';
    }
  }

  // Lugha ya ukurasa
  function applyLang() {
    document.documentElement.lang = lang;

    langToggle.textContent =
      lang === 'sw' ? 'English' : 'Kiswahili';

    if (introTitle) {
      introTitle.textContent = t[lang].intro;
    }

    if (introText) {
      introText.textContent = t[lang].welcome;
    }

    search.placeholder = t[lang].search;
    more.textContent = t[lang].more;

    renderCats();
    render();
  }

  // Makundi ya makala
  function renderCats() {
    const categories = [
      ...new Set(all.map(a => a.category).filter(Boolean))
    ];

    cats.replaceChildren();

    const names = [
      { value: 'all', label: t[lang].all },
      ...categories.map(name => ({
        value: name,
        label: name
      }))
    ];

    names.forEach(item => {
      const button = document.createElement('button');

      button.type = 'button';
      button.className = 'chip';

      if (active === item.value) {
        button.classList.add('active');
      }

      button.textContent = item.label;
      button.dataset.cat = item.value;

      button.addEventListener('click', () => {
        active = item.value;
        shown = 8;

        renderCats();
        render();
      });

      cats.appendChild(button);
    });
  }

  // Kutafuta makala
  function matchesSearch(article, query) {
    if (!query) return true;

    const searchable = [
      article.title_sw,
      article.title_en,
      article.content_sw,
      article.content_en,
      article.category
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase();

    return searchable.includes(query);
  }

  // Tengeneza kadi ya makala
  function createArticleCard(article) {
    const title = val(article, 'title_sw', 'title_en');
    const body = val(article, 'content_sw', 'content_en');

    const card = document.createElement('article');
    card.className = 'article-card';

    const href = new URL(
      'article.html',
      window.location.href
    );

    href.searchParams.set('id', article.id);
    href.searchParams.set('lang', lang);

    const imageUrl = safeImageUrl(article.image_url);

    if (imageUrl) {
      const imageLink = document.createElement('a');
      imageLink.href = href.href;

      const image = document.createElement('img');
      image.src = imageUrl;
      image.alt = title;
      image.loading = 'lazy';
      image.decoding = 'async';

      imageLink.appendChild(image);
      card.appendChild(imageLink);
    }

    const copy = document.createElement('div');
    copy.className = 'card-copy';

    const meta = document.createElement('p');
    meta.className = 'meta';

    meta.textContent =
      `${article.category || t[lang].category}` +
      (date(article.published_at)
        ? ` · ${date(article.published_at)}`
        : '');

    const heading = document.createElement('h2');
    const titleLink = document.createElement('a');

    titleLink.href = href.href;
    titleLink.textContent = title;

    heading.appendChild(titleLink);

    const description = document.createElement('p');

    description.textContent =
      body.slice(0, 180) +
      (body.length > 180 ? '…' : '');

    const readLink = document.createElement('a');

    readLink.className = 'read-link';
    readLink.href = href.href;
    readLink.textContent = `${t[lang].read} →`;

    copy.append(meta, heading, description, readLink);
    card.appendChild(copy);

    return card;
  }

  // Onyesha makala
  function render() {
    const query = search.value
      .trim()
      .toLocaleLowerCase();

    const filtered = all.filter(article => {
      const categoryMatch =
        active === 'all' || article.category === active;

      return categoryMatch &&
        matchesSearch(article, query);
    });

    list.replaceChildren();

    if (!filtered.length) {
      showMessage(
        all.length ? t[lang].empty : t[lang].none
      );
      return;
    }

    filtered.slice(0, shown).forEach(article => {
      list.appendChild(createArticleCard(article));
    });

    more.hidden = filtered.length <= shown;
  }

  // Kubadilisha lugha
  langToggle.addEventListener('click', () => {
    lang = lang === 'sw' ? 'en' : 'sw';

    try {
      localStorage.setItem('supernews_lang', lang);
    } catch (_) {}

    applyLang();
  });

  // Makala zaidi
  more.addEventListener('click', () => {
    shown += 8;
    render();
  });

  // Utafutaji
  search.addEventListener('input', () => {
    shown = 8;
    render();
  });

  // Unganisha Supabase
  const connected =
    cfg.SUPABASE_URL?.startsWith('https://') &&
    cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_ANON_KEY.startsWith('WEKA_') &&
    window.supabase &&
    typeof window.supabase.createClient === 'function';

  if (!connected) {
    showMessage(t[lang].connection);
    applyLang();
    return;
  }

  // Hali ya kupakia
  showMessage(t[lang].loading);

  let db;

  try {
    db = window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_ANON_KEY
    );
  } catch (error) {
    console.error('SUPERNEWS Supabase:', error);
    showMessage(t[lang].connection);
    return;
  }

  // Pata makala zilizochapishwa
  db.from('articles')
    .select(
      'id,title_sw,title_en,content_sw,content_en,image_url,category,published_at'
    )
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .then(({ data, error }) => {
      if (error) {
        console.error('SUPERNEWS articles:', error);
        showMessage(t[lang].error);
        return;
      }

      all = Array.isArray(data) ? data : [];

      applyLang();
    })
    .catch(error => {
      console.error('SUPERNEWS connection:', error);
      showMessage(t[lang].error);
    });

  // Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js')
        .catch(error => {
          console.warn('Service Worker:', error);
        });
    });
  }

})();
