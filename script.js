const BASE_URL = 'https://www.omdbapi.com/';
const KEY_STORAGE = 'omdb_api_key';

const DEFAULT_KEY = 'eb909bc8';

const $ = (id) => document.getElementById(id);
const els = {
  keyForm: $('keyform'), keyInput: $('apikey'), keyMsg: $('keymsg'),
  form: $('controls'), search: $('search'), type: $('type'), year: $('year'), sort: $('sort'),
  status: $('status'), loader: $('loader'), retry: $('retry'),
  results: $('results'), more: $('more'), dialog: $('details'),
};

let apiKey = readKey();
let movies = [];
let totalResults = 0;
let page = 1;
let requestId = 0;
let debounceTimer;

function readKey() {
  try { return localStorage.getItem(KEY_STORAGE) || DEFAULT_KEY; } catch { return DEFAULT_KEY; }
}

function saveKey(key) {
  try { localStorage.setItem(KEY_STORAGE, key); } catch { /* storage unavailable */ }
}

/* ---------- API ---------- */

async function callApi(params) {
  const url = new URL(BASE_URL);
  url.search = new URLSearchParams({ apikey: apiKey, ...params });

  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const data = await response.json();
  if (data.Response === 'False') {
    const error = new Error(data.Error || 'Unknown error');
    error.apiError = true;
    throw error;
  }
  return data;
}

/* ---------- Search ---------- */

async function runSearch({ append = false } = {}) {
  if (!apiKey) return showKeyForm();

  const query = els.search.value.trim();
  if (!query) {
    movies = [];
    totalResults = 0;
    render();
    els.status.textContent = 'Type a title to search.';
    return;
  }

  const id = ++requestId;
  page = append ? page + 1 : 1;

  els.loader.hidden = false;
  els.retry.hidden = true;
  els.more.hidden = true;
  els.status.textContent = 'Loading…';

  try {
    const params = { s: query, page };
    if (els.type.value) params.type = els.type.value;
    if (els.year.value) params.y = els.year.value;

    const data = await callApi(params);
    if (id !== requestId) return; // a newer search replaced this one

    const seen = new Set(append ? movies.map((m) => m.imdbID) : []);
    const fresh = data.Search.filter((m) => !seen.has(m.imdbID));
    movies = append ? [...movies, ...fresh] : fresh;
    totalResults = Number(data.totalResults) || movies.length;
    render();
  } catch (error) {
    if (id !== requestId) return;
    handleSearchError(error, append);
  } finally {
    if (id === requestId) els.loader.hidden = true;
  }
}

function handleSearchError(error, append) {
  console.error(error);
  if (append) page -= 1;

  if (error.apiError && /not found/i.test(error.message)) {
    movies = [];
    totalResults = 0;
    render();
    els.status.textContent = 'No results. Try a different title, type or year.';
  } else if (error.apiError && /api key/i.test(error.message)) {
    showKeyForm('That API key was rejected. Check it and try again.');
  } else if (error.apiError) {
    els.status.textContent = `The API reported: ${error.message}`;
  } else {
    els.status.textContent = 'Could not reach the movie service. Check your connection and try again.';
    els.retry.hidden = false;
  }
}

/* ---------- Rendering ---------- */

const yearOf = (movie) => parseInt(movie.Year, 10) || 0;

const sorters = {
  relevance: () => 0,
  'year-desc': (a, b) => yearOf(b) - yearOf(a),
  'year-asc': (a, b) => yearOf(a) - yearOf(b),
  title: (a, b) => a.Title.localeCompare(b.Title),
};

function render() {
  const sorted = [...movies].sort(sorters[els.sort.value]);
  els.results.replaceChildren(...sorted.map(createCard));

  if (movies.length) {
    els.status.textContent = `Showing ${movies.length} of ${totalResults} results.`;
  }
  els.more.hidden = movies.length === 0 || movies.length >= totalResults;
}

function createCard(movie) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'card';
  button.addEventListener('click', () => showDetails(movie));

  button.append(
    createPoster(movie.Poster, ''),
    createSpan('badge', movie.Type),
    createSpan('title', movie.Title),
    createSpan('meta', movie.Year)
  );
  item.append(button);
  return item;
}

// Returns an <img>, or a text placeholder if the poster is missing or fails to load.
function createPoster(url, alt) {
  if (!url || url === 'N/A') return createPlaceholder();
  const img = document.createElement('img');
  img.src = url;
  img.alt = alt;
  img.loading = 'lazy';
  img.addEventListener('error', () => img.replaceWith(createPlaceholder()));
  return img;
}

function createPlaceholder() {
  const div = document.createElement('div');
  div.className = 'placeholder';
  div.textContent = 'No poster';
  return div;
}

function createSpan(className, text) {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  return span;
}

/* ---------- Details modal ---------- */

let detailsRequest = 0;

async function showDetails(movie) {
  const id = ++detailsRequest;
  const poster = $('details-poster');
  const facts = $('details-facts');
  const message = $('details-message');

  $('details-title').textContent = `${movie.Title} (${movie.Year})`;
  $('details-summary').textContent = '';
  facts.replaceChildren();
  message.textContent = 'Loading details…';

  if (movie.Poster && movie.Poster !== 'N/A') {
    poster.src = movie.Poster;
    poster.alt = `Poster for ${movie.Title}`;
    poster.hidden = false;
  } else {
    poster.hidden = true;
  }
  els.dialog.showModal();

  try {
    const data = await callApi({ i: movie.imdbID, plot: 'full' });
    if (id !== detailsRequest) return;

    message.textContent = '';
    $('details-summary').textContent = valid(data.Plot) ? data.Plot : 'No summary available.';

    const info = {
      'IMDb rating': valid(data.imdbRating) ? `${data.imdbRating} / 10` : null,
      Genre: data.Genre,
      Runtime: data.Runtime,
      Director: data.Director,
      Actors: data.Actors,
      Released: data.Released,
      Rated: data.Rated,
      Awards: data.Awards,
    };

    facts.replaceChildren(
      ...Object.entries(info)
        .filter(([, value]) => valid(value))
        .flatMap(([term, value]) => {
          const dt = document.createElement('dt');
          const dd = document.createElement('dd');
          dt.textContent = term;
          dd.textContent = value;
          return [dt, dd];
        })
    );
  } catch (error) {
    if (id !== detailsRequest) return;
    console.error(error);
    message.textContent = 'Could not load details. Close this and try again.';
  }
}

const valid = (value) => Boolean(value) && value !== 'N/A';

/* ---------- API key form ---------- */

function showKeyForm(message) {
  els.keyForm.hidden = false;
  els.loader.hidden = true;
  if (message) els.keyMsg.textContent = message;
  els.keyInput.focus();
}

els.keyForm.addEventListener('submit', (event) => {
  event.preventDefault();
  apiKey = els.keyInput.value.trim();
  saveKey(apiKey);
  els.keyForm.hidden = true;
  runSearch();
});

$('changekey').addEventListener('click', () => {
  els.keyInput.value = apiKey;
  showKeyForm('Enter a new OMDb API key.');
});

/* ---------- Events ---------- */

els.form.addEventListener('submit', (event) => {
  event.preventDefault();
  clearTimeout(debounceTimer);
  runSearch();
});

els.search.addEventListener('input', () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(runSearch, 450);
});

els.type.addEventListener('change', () => runSearch());
els.year.addEventListener('change', () => runSearch());
els.sort.addEventListener('change', render);
els.more.addEventListener('click', () => runSearch({ append: true }));
els.retry.addEventListener('click', () => runSearch());

// The reset event fires before fields clear, so search on the next tick.
els.form.addEventListener('reset', () => setTimeout(() => {
  els.search.value = '';
  runSearch();
}));

if (apiKey) {
  runSearch();
} else {
  showKeyForm();
  els.status.textContent = 'Add an API key to start searching.';
}
