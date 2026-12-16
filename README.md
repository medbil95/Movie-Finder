# Movie Finder (Academic Demo)

A small web app to search movies and series and view a detail card with poster and summary. Data comes from IMDb via the OMDb API.

## API
[OMDb API](https://www.omdbapi.com/), which serves IMDb data. A free API key is required: https://www.omdbapi.com/apikey.aspx (the free tier allows 1,000 requests per day).

| Endpoint | Used for |
|---|---|
| `GET https://www.omdbapi.com/?apikey=KEY&s=TITLE&type=movie&y=YEAR&page=N` | Search results (title, year, type, poster) |
| `GET https://www.omdbapi.com/?apikey=KEY&i=IMDB_ID&plot=full` | Full details for the modal (plot, rating, cast, runtime) |

## How to run
1. Unzip and keep all files in one folder.
2. Open `index.html` in a browser, or run `python -m http.server 8000` and visit http://localhost:8000.
3. Paste your OMDb API key when asked. It is saved in your browser's local storage only.

## Deploy to GitHub Pages
1. Push the files to a GitHub repository (do not commit your key).
2. Settings > Pages > Deploy from a branch > `main` and `/ (root)`.
3. Each visitor enters their own key on first use.

## Features
- Search by title (debounced), filter by type and year, sort loaded results, "Load more" pagination
- Details modal fetched per title: poster, IMDb rating, genre, runtime, director, cast, plot
- Loading indicator, empty-state message, and errors for network failure, no results and invalid key
- Keyboard-navigable controls, labelled inputs, skip link, alt text, readable contrast
- Responsive Grid and Flexbox layout

## Limitations
- Requires an internet connection and a free OMDb key; the daily request limit applies.
- OMDb has no "list all" endpoint, so a search term is required.
- Sorting applies only to the results already loaded.
- Because this is a static site, the key is stored in the visitor's browser and is not secret.
- Not an official IMDb API. Some titles lack posters or details.

## Credits
- Data: OMDb API (omdbapi.com), IMDb data. Not affiliated with IMDb.
