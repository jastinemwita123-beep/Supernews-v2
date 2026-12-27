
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

  if (!list || !cats || !search || !langToggle) {
    console.error('SUPERNEWS: HTML elements muhimu hazipo.');
    return;
  }

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  let lang = 'sw';

  try {
    lang = localStorage.getItem('supernews_lang') || 'sw';
  } catch (_) {}

  if (!['sw', 'en'].includes(lang)) lang = 'sw';

  let all = [];
  let active = 'all';

  const t = {
    sw: {
      intro: 'Habari na makala zenye maana.',
      welcome: 'Karibu SUPERNEWS! — Tanzania Yetu, Habari Zetu.',
      search: 'Tafuta makala...',
      all: 'Zote',
      none: 'Bado hakuna makala zilizochapishwa.',
      empty: 'Hakuna makala iliyopatikana.',
      read: 'Soma makala',
      category: 'Makala',
      loading: 'Inapakia makala...',
      error: 'Imeshindikana kupakia makala. Tafadhali jaribu tena.',
      connection: 'Supabase bado haijaunganishwa.'
    },
    en: {
      intro: 'News and articles that matter.',
      welcome: 'Welcome to SUPERNEWS! — Our Tanzania, Our Stories.',
      search: 'Search articles...',
      all: 'All',
      none: 'No articles have been published yet.',
      empty: 'No articles found.',
      read: 'Read article',
      category: 'Article',
      loading: 'Loading articles...',
      error: 'Could not load articles. Please try again.',
      connection: 'Supabase is not connected.'
    }
  };

  const val = (article, sw, en) => {
    if (lang === 'en') {
      return article[en] || article[sw] || '';
    }

    return article[sw] || article[en] || '';
  };

  function date(value) {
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
  }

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

    if (more) more.hidden = true;
  }

  function safeImageUrl(value) {
    if (!value) return '';

    try {
      const url = new URL(value);

      if (url.protocol !== 'https:') return '';

      return url.href;
    } catch (_) {
      return '';
    }
  }

  function articleURL(article) {
    const url = new URL(
      '/article.html',
      window.location.origin
    );

    url.searchParams.set('id', String(article.id));
    url.searchParams.set('lang', lang);

    return url.href;
  }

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

    renderCats();
    render();
  }

  function renderCats() {
    const categories = [
      ...new Set(
        all.map(article => article.category).filter(Boolean)
      )
    ];

    cats.replaceChildren();

    const items = [
      { value: 'all', label: t[lang].all },
      ...categories.map(name => ({
        value: name,
        label: name
      }))
    ];

    items.forEach(item => {
      const button = document.createElement('button');

      button.type = 'button';
      button.className = 'chip';
      button.textContent = item.label;

      if (active === item.value) {
        button.classList.add('active');
      }

      button.addEventListener('click', () => {
        active = item.value;
        renderCats();
        render();
      });

      cats.appendChild(button);
    });
  }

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

  function createArticleCard(article) {
    const title = val(article, 'title_sw', 'title_en');
    const body = val(article, 'content_sw', 'content_en');

    const card = document.createElement('article');
    card.className = 'article-card';

    const href = articleURL(article);

    // Picha yenye kiungo cha makala
    const imageUrl = safeImageUrl(article.image_url);

    if (imageUrl) {
      const imageLink = document.createElement('a');
      imageLink.href = href;
      imageLink.setAttribute('aria-label', title);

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
    titleLink.href = href;
    titleLink.textContent = title;

    heading.appendChild(titleLink);

    const description = document.createElement('p');

    description.textContent =
      body.slice(0, 180) +
      (body.length > 180 ? '…' : '');

    const readLink = document.createElement('a');
    readLink.className = 'read-link';
    readLink.href = href;
    readLink.textContent = t[lang].read;

    copy.append(meta, heading, description, readLink);
    card.appendChild(copy);

    return card;
  }

  // Onyesha makala zote na viungo vyake kwenye HTML DOM
  function render() {
    const query = search.value
      .trim()
      .toLocaleLowerCase();

    const filtered = all.filter(article => {
      const categoryMatch =
        active === 'all' ||
        article.category === active;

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

    const fragment = document.createDocumentFragment();

    filtered.forEach(article => {
      fragment.appendChild(createArticleCard(article));
    });

    list.appendChild(fragment);

    // Makala zote zinaonekana bila kubonyeza Load More
    if (more) more.hidden = true;
  }

  // Kubadilisha lugha
  langToggle.addEventListener('click', () => {
    lang = lang === 'sw' ? 'en' : 'sw';

    try {
      localStorage.setItem('supernews_lang', lang);
    } catch (_) {}

    applyLang();
  });

  // Supabase connection
  const connected =
    typeof cfg.SUPABASE_URL === 'string' &&
    cfg.SUPABASE_URL.startsWith('https://') &&
    typeof cfg.SUPABASE_ANON_KEY === 'string' &&
    cfg.SUPABASE_ANON_KEY.length > 0 &&
    !cfg.SUPABASE_ANON_KEY.startsWith('WEKA_') &&
    window.supabase &&
    typeof window.supabase.createClient === 'function';

  if (!connected) {
    showMessage(t[lang].connection);
    applyLang();
    return;
  }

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

  // Pakua makala zote zilizochapishwa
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

      all = Array.isArray(data)
        ? data.filter(article =>
            article.id !== null &&
            article.id !== undefined
          )
        : [];

      applyLang();
    })
    .catch(error => {
      console.error('SUPERNEWS connection:', error);
      showMessage(t[lang].error);
    });

  // Utafutaji
  search.addEventListener('input', render);

  // Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js')
        .catch(error => {
          console.warn('SUPERNEWS Service Worker:', error);
        });
    });
  }

})();

